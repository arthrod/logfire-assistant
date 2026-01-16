import hashlib
import json
import logging
from collections.abc import Callable, Coroutine
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, TypeVar

import httpx
from logfire.query_client import AsyncLogfireQueryClient

from app.clients.redis import RedisClient
from app.core.config import settings
from app.core.exceptions import ExternalServiceError, ValidationError

logger = logging.getLogger(__name__)

DEFAULT_DATA_REGION = "us"
BASE_URL_US = "https://logfire-us.pydantic.dev"
BASE_URL_EU = "https://logfire-eu.pydantic.dev"
CACHE_TTL = 300  # 5 minutes

T = TypeVar("T")

_env_cache: dict[str, tuple[list[str], datetime]] = {}


@dataclass
class LogfireTokenInfo:
    """Information about a Logfire read token."""

    organization_name: str
    project_name: str


def get_logfire_base_url(data_region: str) -> str:
    """Get Logfire API base URL for the given data region."""
    if data_region == "eu":
        return BASE_URL_EU
    return BASE_URL_US


def _make_cache_key(read_token: str) -> str:
    """Generate cache key based on hashed read token."""
    token_hash = hashlib.sha256(read_token.encode()).hexdigest()[:16]
    return f"environments:{token_hash}"


def _parse_environments_response(result: dict | list) -> list[str]:
    """Parse environments from various Logfire response formats."""
    environments: list[str] = []

    if isinstance(result, dict) and "rows" in result:
        for row in result["rows"]:
            if isinstance(row, dict):
                val = row.get("deployment_environment")
                if val:
                    environments.append(str(val))
            elif isinstance(row, (list, tuple)) and row:
                environments.append(str(row[0]))
            elif row is not None:
                environments.append(str(row))
    elif isinstance(result, list):
        for row in result:
            if isinstance(row, dict):
                val = row.get("deployment_environment")
                if val:
                    environments.append(str(val))
            elif isinstance(row, (list, tuple)) and row:
                environments.append(str(row[0]))
            elif row is not None:
                environments.append(str(row))

    return sorted(set(environments))


def schema_to_sql(schema_json: dict) -> str:
    """Convert Logfire schema JSON to SQL CREATE TABLE statements."""
    sql_commands: list[str] = []

    for table in schema_json.get("tables", []):
        table_name = table["name"]
        columns: list[str] = []

        for col_name, col_info in table.get("schema", {}).items():
            data_type = col_info.get("data_type", "TEXT")
            nullable = col_info.get("nullable", True)
            description = col_info.get("description", "").strip()

            column_def = f"    {col_name} {data_type}"
            if not nullable:
                column_def += " NOT NULL"
            if description:
                column_def += f"  -- {description}"

            columns.append(column_def)

        if columns:
            create_table = f"CREATE TABLE {table_name} (\n" + ",\n".join(columns) + "\n);"
            sql_commands.append(create_table)

    return "\n\n".join(sql_commands)


async def _handle_request(
    operation: Callable[[], Coroutine[Any, Any, T]],
    timeout: float,
    error_context: str,
) -> T:
    """Execute a Logfire API request with standardized error handling."""
    try:
        return await operation()
    except httpx.TimeoutException as e:
        raise ExternalServiceError(
            message=f"Logfire API timed out while {error_context}",
            details={"timeout_seconds": timeout},
        ) from e
    except httpx.HTTPStatusError as e:
        if e.response.status_code == 401:
            raise ExternalServiceError(
                message="Invalid Logfire read token",
                details={"status_code": 401},
            ) from e
        if e.response.status_code == 400:
            raise ExternalServiceError(
                message="Invalid SQL query",
                details={"error": e.response.text[:500]},
            ) from e
        raise ExternalServiceError(
            message=f"Logfire API error: {e.response.status_code}",
            details={"status_code": e.response.status_code, "body": e.response.text[:500]},
        ) from e
    except httpx.RequestError as e:
        raise ExternalServiceError(
            message="Failed to connect to Logfire API",
            details={"error": str(e)},
        ) from e


class LogfireService:
    """Service for querying Logfire telemetry data and metadata.

    Combines query execution and metadata fetching with optional Redis caching.
    """

    def __init__(
        self,
        read_token: str | None = None,
        data_region: str = DEFAULT_DATA_REGION,
        redis_client: RedisClient | None = None,
    ):
        """Initialize the Logfire service.

        Args:
            read_token: Logfire read token for authentication.
            data_region: Data region ('us' or 'eu').
            redis_client: Optional Redis client for caching.
        """
        self.read_token = read_token
        self.data_region = data_region
        self.redis_client = redis_client
        self.base_url = get_logfire_base_url(data_region)
        self.timeout = settings.LOGFIRE_QUERY_TIMEOUT

    def _validate_token(self) -> str:
        """Validate that read token is configured and return it.

        Returns:
            The validated read token.

        Raises:
            ValidationError: If read token is not configured.
        """
        if not self.read_token:
            raise ValidationError(
                message="Logfire read token not configured",
                details={"hint": "Please add your Logfire read token in settings"},
            )
        return self.read_token

    async def query_json(
        self,
        sql: str,
        *,
        min_timestamp: datetime | None = None,
        max_timestamp: datetime | None = None,
        limit: int = 500,
    ) -> list[dict[str, Any]]:
        """Execute SQL query and return results as JSON rows.

        Args:
            sql: SQL query to execute.
            min_timestamp: Filter for start_timestamp >= this value.
            max_timestamp: Filter for start_timestamp <= this value.
            limit: Maximum rows to return (max 10000).

        Returns:
            List of dictionaries representing rows.

        Raises:
            ValidationError: If read token is not configured.
            ExternalServiceError: If the query fails.
        """
        token = self._validate_token()

        async def _execute() -> list[dict[str, Any]]:
            async with AsyncLogfireQueryClient(
                read_token=token,
                base_url=self.base_url,
                timeout=self.timeout,  # type: ignore[arg-type]
            ) as client:
                return await client.query_json_rows(  # type: ignore[return-value]
                    sql=sql,
                    min_timestamp=min_timestamp,
                    max_timestamp=max_timestamp,
                    limit=min(limit, 10000),
                )

        return await _handle_request(_execute, self.timeout, "executing query")

    async def get_token_info(self) -> LogfireTokenInfo:
        """Get information about the read token (organization and project name)."""
        token = self._validate_token()

        async def _execute() -> LogfireTokenInfo:
            async with AsyncLogfireQueryClient(
                read_token=token,
                base_url=self.base_url,
                timeout=self.timeout,  # type: ignore[arg-type]
            ) as client:
                token_info = await client.info()
                org_name = token_info.get("organization_name", "")
                proj_name = token_info.get("project_name", "")
                logger.info(f"Token info: org={org_name}, project={proj_name}")
                return LogfireTokenInfo(
                    organization_name=org_name,
                    project_name=proj_name,
                )

        return await _handle_request(_execute, self.timeout, "fetching token info")

    async def get_schema(self) -> str:
        """Fetch database schema from Logfire API and convert to SQL format."""
        token = self._validate_token()

        async def _execute() -> str:
            async with AsyncLogfireQueryClient(
                read_token=token,
                base_url=self.base_url,
                timeout=self.timeout,  # type: ignore[arg-type]
            ) as client:
                response = await client.client.get("/v1/schemas")
                response.raise_for_status()
                schema_data = response.json()
                return schema_to_sql(schema_data)

        return await _handle_request(_execute, self.timeout, "fetching schema")

    async def _get_environments_from_cache(self) -> list[str] | None:
        """Try to get environments from cache (Redis or in-memory)."""
        cache_key = _make_cache_key(self.read_token or "")

        if self.redis_client:
            try:
                cached = await self.redis_client.get(cache_key)
                if cached:
                    logger.debug(f"Cache hit (Redis) for {cache_key}")
                    return json.loads(cached)
            except Exception as e:
                logger.warning(f"Redis cache read failed: {e}")

        if cache_key in _env_cache:
            envs, expires = _env_cache[cache_key]
            if datetime.now() < expires:
                logger.debug(f"Cache hit (in-memory) for {cache_key}")
                return envs
            del _env_cache[cache_key]

        return None

    async def _set_environments_cache(self, environments: list[str]) -> None:
        """Store environments in cache (Redis and in-memory)."""
        cache_key = _make_cache_key(self.read_token or "")
        cache_value = json.dumps(environments)

        if self.redis_client:
            try:
                await self.redis_client.set(cache_key, cache_value, ttl=CACHE_TTL)
                logger.debug(f"Cached in Redis: {cache_key}")
            except Exception as e:
                logger.warning(f"Redis cache write failed: {e}")

        _env_cache[cache_key] = (
            environments,
            datetime.now() + timedelta(seconds=CACHE_TTL),
        )

    async def _query_environments(self, days: int = 7) -> list[str]:
        """Query Logfire for distinct deployment environments."""
        token = self._validate_token()

        sql = f"""
            SELECT DISTINCT deployment_environment
            FROM records
            WHERE start_timestamp >= now() - INTERVAL '{days} days'
              AND deployment_environment IS NOT NULL
              AND deployment_environment != ''
            ORDER BY deployment_environment
        """

        async def _execute() -> list[str]:
            async with AsyncLogfireQueryClient(
                read_token=token,
                base_url=self.base_url,
                timeout=self.timeout,  # type: ignore[arg-type]
            ) as client:
                result = await client.query_json_rows(sql=sql, limit=100)
                environments = _parse_environments_response(result)  # type: ignore[arg-type]
                logger.info(f"Found {len(environments)} environments: {environments}")
                return environments

        return await _handle_request(_execute, self.timeout, "fetching environments")

    async def get_environments(
        self,
        force_refresh: bool = False,
        days: int = 7,
    ) -> tuple[list[str], bool]:
        """Get list of deployment environments with caching.

        Args:
            force_refresh: If True, bypass cache and query Logfire directly.
            days: Number of days to look back for environments.

        Returns:
            Tuple of (environments_list, from_cache).
        """
        if not force_refresh:
            cached = await self._get_environments_from_cache()
            if cached is not None:
                return cached, True

        environments = await self._query_environments(days=days)
        await self._set_environments_cache(environments)

        return environments, False

    async def invalidate_environments_cache(self) -> None:
        """Force invalidate the environments cache for this token."""
        cache_key = _make_cache_key(self.read_token or "")

        if self.redis_client:
            try:
                await self.redis_client.delete(cache_key)
                logger.debug(f"Invalidated Redis cache: {cache_key}")
            except Exception as e:
                logger.warning(f"Failed to invalidate Redis cache: {e}")

        if cache_key in _env_cache:
            del _env_cache[cache_key]
            logger.debug(f"Invalidated in-memory cache: {cache_key}")
