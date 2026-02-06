"""Direct SQL execution tool for Logfire telemetry data.

The agent writes SQL directly using the schema in its system prompt.
This tool only validates the SQL structure and executes it against Logfire.
"""

import hashlib
import json
import logging
import re
import time
from dataclasses import dataclass

from pydantic_ai import RunContext

from app.agents.deps import Deps
from app.services.logfire import LogfireService

logger = logging.getLogger(__name__)

SCHEMA_CACHE_TTL = 300

_schema_cache: dict[str, tuple[str, float]] = {}

FORBIDDEN_SQL_KEYWORDS = re.compile(
    r"\b(DELETE|UPDATE|INSERT|DROP|ALTER|TRUNCATE|CREATE|GRANT|REVOKE|EXEC|EXECUTE)\b",
    re.IGNORECASE,
)

UNSUPPORTED_FUNCTIONS = {
    "approx_percentile": "PERCENTILE_CONT",
    "max_by": "MAX with subquery or manual filtering",
    "min_by": "MIN with subquery or manual filtering",
    "map_keys": "JSON access with ->> operator",
    "map_values": "JSON access with ->> operator",
}


@dataclass
class ValidationResult:
    is_valid: bool
    error: str | None = None


def _error_response(error: str, hint: str, **extra) -> str:
    return json.dumps({"error": error, "hint": hint, **extra})


def _make_cache_key(read_token: str, data_region: str) -> str:
    """Create cache key from token and region."""
    combined = f"{read_token}:{data_region}"
    return hashlib.sha256(combined.encode()).hexdigest()[:16]


async def _get_schema_cached(read_token: str, data_region: str) -> str | None:
    """Get schema from in-memory cache or fetch from API."""
    cache_key = _make_cache_key(read_token, data_region)

    if cache_key in _schema_cache:
        schema_sql, expires_at = _schema_cache[cache_key]
        if time.time() < expires_at:
            return schema_sql
        del _schema_cache[cache_key]

    try:
        logfire_service = LogfireService(
            read_token=read_token,
            data_region=data_region,
        )
        schema_sql = await logfire_service.get_schema()
        _schema_cache[cache_key] = (schema_sql, time.time() + SCHEMA_CACHE_TTL)
        logger.info(f"Fetched and cached schema ({len(schema_sql)} chars)")
        return schema_sql
    except Exception as e:
        logger.warning(f"Failed to fetch schema: {e}")
        return None


def clean_sql_markdown(sql: str) -> str:
    """Remove markdown code block formatting from SQL."""
    sql = sql.strip()
    if sql.startswith("```sql"):
        return sql.replace("```sql", "").replace("```", "").strip()
    if sql.startswith("```"):
        return sql.replace("```", "").strip()
    return sql


def validate_sql(sql: str) -> ValidationResult:
    """Validate SQL query for safety and DataFusion compatibility."""
    sql_upper = sql.upper().strip()

    if not sql_upper.startswith("SELECT"):
        return ValidationResult(False, "Only SELECT queries are allowed")

    if match := FORBIDDEN_SQL_KEYWORDS.search(sql_upper):
        return ValidationResult(False, f"Forbidden keyword: {match.group(1)}")

    sql_no_strings = re.sub(r"'[^']*'", "", sql)
    sql_trimmed = sql_no_strings.rstrip().rstrip(";").rstrip()
    if ";" in sql_trimmed:
        return ValidationResult(False, "Multiple statements not allowed")

    for func, alternative in UNSUPPORTED_FUNCTIONS.items():
        if re.search(rf"\b{func}\s*\(", sql, re.IGNORECASE):
            return ValidationResult(
                False,
                f"Function '{func}' is not supported in DataFusion. Use {alternative} instead.",
            )

    # Detect PostgreSQL-style type casts (::json, ::text, etc.) — not supported in DataFusion
    if re.search(r"::\w+", sql_no_strings):
        cast_match = re.search(r"::(\w+)", sql_no_strings)
        cast_type = cast_match.group(1) if cast_match else "type"
        return ValidationResult(
            False,
            f"PostgreSQL-style cast '::{cast_type}' is not supported in DataFusion. "
            f"Use CAST(expression AS {cast_type.upper()}) instead, or access JSON with ->> directly.",
        )

    return ValidationResult(True)


async def execute_sql(ctx: RunContext[Deps], sql_query: str) -> str:
    """Execute a validated SQL query against Logfire telemetry data.

    YOU write the SQL using the database schema and SQL rules in your system prompt.
    This tool only validates the SQL structure and executes it.

    RULES:
    - Only SELECT queries are allowed (no DELETE, UPDATE, INSERT, DROP, etc.)
    - No CTEs (WITH), subqueries, or window functions
    - Always include LIMIT (default 500, max 10000)
    - Always include time filter unless querying specific trace_id

    Args:
        ctx: Runtime context with dependencies.
        sql_query: Raw SQL query string. Must be a SELECT query.

    Returns:
        JSON with sql_used, data, and row_count on success,
        or error details if validation/execution fails.
    """
    deps = ctx.deps

    if not deps.logfire_read_token:
        return _error_response(
            "No Logfire read token configured",
            "Please add your Logfire read token in the extension settings",
        )

    sql = clean_sql_markdown(sql_query)

    validation = validate_sql(sql)
    if not validation.is_valid:
        return _error_response(
            f"SQL validation failed: {validation.error}",
            "Fix the SQL and call execute_sql again.",
            sql_attempted=sql,
        )

    data_region = deps.logfire_data_region or "us"

    try:
        logger.info(f"Executing SQL: {sql[:200]}...")
        logfire_service = LogfireService(
            read_token=deps.logfire_read_token,
            data_region=data_region,
        )

        data = await logfire_service.query_json(sql=sql)

        result = {
            "sql_used": sql,
            "data": data,
            "row_count": len(data) if isinstance(data, list) else 0,
        }

        return json.dumps(result, indent=2, default=str)

    except Exception as e:
        logger.exception(f"Error executing SQL: {e}")
        return _error_response(
            str(e),
            "Check column names against the schema and try again.",
            error_type=type(e).__name__,
            sql_attempted=sql,
        )
