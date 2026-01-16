import hashlib
import json
import logging
import re
import time
from dataclasses import dataclass
from typing import TYPE_CHECKING

from pydantic_ai import RunContext

from app.agents.sql_agent import SQLAgentDeps, get_sql_agent

if TYPE_CHECKING:
    from app.agents.assistant import Deps
from app.services.logfire import LogfireService

logger = logging.getLogger(__name__)

DEFAULT_MODEL_ID = "gpt-4o-mini"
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

    return ValidationResult(True)


async def _generate_sql_with_retry(
    sql_agent,
    question: str,
    deps: SQLAgentDeps,
    max_retries: int = 1,
) -> tuple[str, str, list[str]]:
    """Generate SQL, retrying on DataFusion validation errors."""
    sql_result = await sql_agent.run(question, deps=deps)
    generated_sql = sql_result.output.sql
    explanation = sql_result.output.explanation
    warnings = sql_result.output.warnings or []

    for attempt in range(max_retries):
        validation = validate_sql(generated_sql)

        if validation.is_valid:
            break

        if "is not supported in DataFusion" not in (validation.error or ""):
            break

        logger.warning(
            f"SQL validation failed (attempt {attempt + 1}), retrying: {validation.error}"
        )
        retry_prompt = (
            f"Your previous query failed validation: {validation.error}\n\n"
            f"Failed SQL: {generated_sql}\n\n"
            f"Original question: {question}\n\n"
            f"Please generate a corrected query."
        )
        sql_result = await sql_agent.run(retry_prompt, deps=deps)
        generated_sql = sql_result.output.sql
        explanation = sql_result.output.explanation
        warnings = sql_result.output.warnings or []
        warnings.append(f"Query was regenerated after validation error: {validation.error}")

    return generated_sql, explanation, warnings


async def query_logfire_data(ctx: "RunContext[Deps]", question: str) -> str:
    """Query Logfire telemetry data using natural language.

    Translates natural language questions into SQL and executes against Logfire.

    Args:
        ctx: Runtime context with dependencies.
        question: Natural language question about the data.
                  Examples:
                  - "Show all errors from the last 6 hours"
                  - "What are the slowest endpoints today?"
                  - "Find LLM token usage grouped by model"
                  - "Get spans for trace abc123..."

    Returns:
        JSON with sql_used, explanation, and data from Logfire.
    """
    deps = ctx.deps

    openai_api_key = getattr(deps, "openai_api_key", None)
    openrouter_api_key = getattr(deps, "openrouter_api_key", None)
    pydantic_ai_gateway_key = getattr(deps, "pydantic_ai_gateway_key", None)

    if not any([openai_api_key, openrouter_api_key, pydantic_ai_gateway_key]):
        return _error_response(
            "No API key configured",
            "Please add your OpenAI, OpenRouter, or Pydantic AI Gateway API key in settings",
        )

    if not deps.logfire_read_token:
        return _error_response(
            "No Logfire read token configured",
            "Please add your Logfire read token in the extension settings",
        )

    model_id = getattr(deps, "model_id", None) or DEFAULT_MODEL_ID
    data_region = deps.logfire_data_region or "us"

    schema_sql = await _get_schema_cached(deps.logfire_read_token, data_region)

    sql_deps = SQLAgentDeps(
        logfire_read_token=deps.logfire_read_token,
        openai_api_key=openai_api_key,
        openrouter_api_key=openrouter_api_key,
        pydantic_ai_gateway_key=pydantic_ai_gateway_key,
        logfire_data_region=data_region,
        current_trace_id=deps.current_trace_id,
        current_project=deps.current_project,
        user_current_time=deps.user_current_time,
        user_timezone=deps.user_timezone,
        logfire_time_range=deps.logfire_time_range,
        selected_environments=deps.selected_environments,
        model_id=model_id,
        schema_sql=schema_sql,
    )

    try:
        logger.info(f"Generating SQL for: {question[:100]}... (model: {model_id})")
        sql_agent = get_sql_agent(
            model_id=model_id,
            openai_api_key=openai_api_key,
            openrouter_api_key=openrouter_api_key,
            pydantic_ai_gateway_key=pydantic_ai_gateway_key,
        )

        generated_sql, explanation, warnings = await _generate_sql_with_retry(
            sql_agent, question, sql_deps
        )

        validation = validate_sql(generated_sql)
        if not validation.is_valid:
            return _error_response(
                f"Generated query failed validation: {validation.error}",
                "The SQL agent generated an invalid query. Please rephrase your question.",
                sql_attempted=generated_sql,
            )

        logger.info(f"Executing SQL: {generated_sql[:200]}...")
        logfire_service = LogfireService(
            read_token=sql_deps.logfire_read_token,
            data_region=sql_deps.logfire_data_region,
        )

        data = await logfire_service.query_json(sql=generated_sql)

        result = {
            "sql_used": generated_sql,
            "explanation": explanation,
            "data": data,
        }
        if warnings:
            result["warnings"] = warnings

        return json.dumps(result, indent=2, default=str)

    except Exception as e:
        logger.exception(f"Error in query_logfire_data: {e}")
        return _error_response(
            str(e),
            "The query failed. Try rephrasing your question or check if the Logfire token is valid.",
            error_type=type(e).__name__,
            question=question,
        )
