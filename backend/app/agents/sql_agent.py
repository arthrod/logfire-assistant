import os
from dataclasses import dataclass

from pydantic import BaseModel, Field
from pydantic_ai import Agent, RunContext
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.models.openrouter import OpenRouterModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.providers.openrouter import OpenRouterProvider

from app.agents.models import LLMProvider, get_model_by_id
from app.agents.prompts.sql_agent import SQL_AGENT_SYSTEM_PROMPT

DEFAULT_MODEL_ID = "gpt-4o-mini"
DEFAULT_DATA_REGION = "us"


@dataclass
class SQLAgentDeps:
    """Dependencies for SQL agent."""

    logfire_read_token: str
    openai_api_key: str | None = None
    openrouter_api_key: str | None = None
    pydantic_ai_gateway_key: str | None = None
    logfire_data_region: str = DEFAULT_DATA_REGION
    current_trace_id: str | None = None
    current_project: str | None = None
    user_current_time: str | None = None
    user_timezone: str | None = None
    # Logfire UI time range from URL (hint, user can override)
    # Format: {"type": "relative", "last": "6h"} or {"type": "absolute", "since": "...", "until": "..."}
    logfire_time_range: dict[str, str] | None = None
    # Environment filter (selected by user in UI)
    selected_environments: list[str] | None = None
    # Model to use (same as main agent for consistency)
    model_id: str = DEFAULT_MODEL_ID
    # Dynamic schema from Logfire API (fetched at runtime)
    schema_sql: str | None = None


class SQLQueryResult(BaseModel):
    """Result from SQL agent - the generated query."""

    sql: str = Field(description="The generated SQL query")
    explanation: str = Field(description="Brief explanation of what the query does")
    warnings: list[str] = Field(default_factory=list, description="Any potential issues or notes")


_sql_agents: dict[tuple[str, str, str], Agent[SQLAgentDeps, SQLQueryResult]] = {}


def _infer_provider(model_id: str) -> LLMProvider:
    """Infer LLM provider from model ID."""
    model_info = get_model_by_id(model_id)
    if model_info:
        return model_info.provider
    if model_id.startswith("gateway/"):
        return LLMProvider.PYDANTIC_AI_GATEWAY
    if "/" in model_id:
        return LLMProvider.OPENROUTER
    return LLMProvider.OPENAI


def _get_api_key(
    provider: LLMProvider,
    model_id: str,
    openai_api_key: str | None,
    openrouter_api_key: str | None,
    pydantic_ai_gateway_key: str | None,
) -> str:
    """Get API key for provider, raising ValueError if not available."""
    key_map = {
        LLMProvider.PYDANTIC_AI_GATEWAY: (pydantic_ai_gateway_key, "Pydantic AI Gateway"),
        LLMProvider.OPENROUTER: (openrouter_api_key, "OpenRouter"),
        LLMProvider.OPENAI: (openai_api_key, "OpenAI"),
    }
    api_key, provider_name = key_map[provider]
    if not api_key:
        raise ValueError(f"{provider_name} API key required for model {model_id}")
    return api_key


def _create_model(
    provider: LLMProvider,
    model_id: str,
    api_key: str,
) -> OpenAIChatModel | OpenRouterModel | str:
    """Create the appropriate model based on provider."""
    if provider == LLMProvider.PYDANTIC_AI_GATEWAY:
        os.environ["PYDANTIC_AI_GATEWAY_API_KEY"] = api_key
        return model_id
    if provider == LLMProvider.OPENROUTER:
        return OpenRouterModel(
            model_id,
            provider=OpenRouterProvider(api_key=api_key),
        )
    return OpenAIChatModel(
        model_id,
        provider=OpenAIProvider(api_key=api_key),
    )


def _build_environment_context(environments: list[str]) -> str:
    """Build environment filter context string."""
    if len(environments) == 1:
        return (
            f"CRITICAL - Environment Filter Active: User is filtering by environment '{environments[0]}'. "
            f"You MUST add 'WHERE deployment_environment = ''{environments[0]}''' to ALL queries. "
            "This filter takes precedence and must always be included."
        )
    env_list = ", ".join(f"'{e}'" for e in environments)
    return (
        f"CRITICAL - Environment Filter Active: User is filtering by environments {environments}. "
        f"You MUST add 'WHERE deployment_environment IN ({env_list})' to ALL queries. "
        "This filter takes precedence and must always be included."
    )


def _build_time_range_context(time_range: dict[str, str]) -> str:
    """Build time range context string."""
    if time_range.get("type") == "relative":
        return (
            f"User is viewing Logfire UI with time range: last {time_range.get('last', '1h')}. "
            "Use this as the default time filter unless user specifies otherwise."
        )
    if time_range.get("type") == "absolute":
        since = time_range.get("since", "")
        until = time_range.get("until", "")
        return (
            f"User is viewing Logfire UI with custom time range: {since} to {until}. "
            "Use these timestamps for filtering unless user specifies otherwise."
        )
    return ""


def _build_dynamic_context(ctx: RunContext[SQLAgentDeps]) -> str:
    """Build dynamic context from the current session."""
    context_parts: list[str] = []

    if ctx.deps.selected_environments:
        context_parts.append(_build_environment_context(ctx.deps.selected_environments))

    if ctx.deps.current_trace_id:
        context_parts.append(f"Current trace_id context: {ctx.deps.current_trace_id}")
        context_parts.append(
            "The user is likely asking about this specific trace. "
            "Use this trace_id in queries when relevant."
        )

    if ctx.deps.current_project:
        context_parts.append(f"Current project: {ctx.deps.current_project}")

    if ctx.deps.user_current_time:
        tz_info = f" ({ctx.deps.user_timezone})" if ctx.deps.user_timezone else ""
        context_parts.append(f"User's current time: {ctx.deps.user_current_time}{tz_info}")
        context_parts.append(
            "Use this as reference for relative time expressions like 'today', 'yesterday', etc."
        )

    if ctx.deps.logfire_time_range and (
        time_ctx := _build_time_range_context(ctx.deps.logfire_time_range)
    ):
        context_parts.append(time_ctx)

    result_parts: list[str] = []

    if ctx.deps.schema_sql:
        result_parts.append(
            "## Database Schema (from Logfire API)\n\n```sql\n" + ctx.deps.schema_sql + "\n```"
        )

    if context_parts:
        result_parts.append("## Current Context\n" + "\n".join(context_parts))

    return "\n\n".join(result_parts)


def get_sql_agent(
    model_id: str,
    openai_api_key: str | None = None,
    openrouter_api_key: str | None = None,
    pydantic_ai_gateway_key: str | None = None,
) -> Agent[SQLAgentDeps, SQLQueryResult]:
    """Get or create the SQL agent for a specific model and API key.

    Args:
        model_id: Model to use (e.g., "gpt-4.1", "anthropic/claude-sonnet-4").
        openai_api_key: OpenAI API key (for OpenAI models).
        openrouter_api_key: OpenRouter API key (for Anthropic/other models).
        pydantic_ai_gateway_key: Pydantic AI Gateway API key (for gateway models).

    Returns:
        Configured SQL agent for text-to-SQL translation.

    Raises:
        ValueError: If no API key is provided for the required provider.
    """
    provider = _infer_provider(model_id)
    api_key = _get_api_key(
        provider, model_id, openai_api_key, openrouter_api_key, pydantic_ai_gateway_key
    )

    cache_key = (provider.value, api_key, model_id)
    if cache_key in _sql_agents:
        return _sql_agents[cache_key]

    model = _create_model(provider, model_id, api_key)

    agent = Agent[SQLAgentDeps, SQLQueryResult](
        model,
        system_prompt=SQL_AGENT_SYSTEM_PROMPT,
        output_type=SQLQueryResult,
    )

    agent.system_prompt(_build_dynamic_context)

    _sql_agents[cache_key] = agent
    return agent
