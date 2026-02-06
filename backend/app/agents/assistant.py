import logging
import os
from typing import Any

from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import (
    ModelRequest,
    ModelResponse,
    SystemPromptPart,
    TextPart,
    UserPromptPart,
)
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.models.openrouter import OpenRouterModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.providers.openrouter import OpenRouterProvider
from pydantic_ai.settings import ModelSettings

from app.agents.deps import DEFAULT_DATA_REGION, CallbackTodoStorage, Deps
from app.agents.models import LLMProvider
from app.agents.prompts.main_agent import LOGFIRE_SYSTEM_PROMPT
from app.agents.tools.chart_tool import generate_chart
from app.agents.tools.sql_executor import _get_schema_cached, execute_sql

logger = logging.getLogger(__name__)

# Re-export for backwards compatibility
__all__ = ["CallbackTodoStorage", "Deps", "get_logfire_agent"]


def _build_user_time_context(ctx: RunContext[Deps]) -> str:
    """Add user's current time to the system prompt."""
    if not ctx.deps.user_current_time:
        return ""
    tz_info = f" ({ctx.deps.user_timezone})" if ctx.deps.user_timezone else ""
    return (
        f"\n\n## Current Time\n"
        f"The user's current time is: {ctx.deps.user_current_time}{tz_info}. "
        f"Use this when interpreting time-related queries like 'in the last hour' or 'today'."
    )


def _build_trace_context(ctx: RunContext[Deps]) -> str:
    """Add current trace context to the system prompt."""
    if not ctx.deps.current_trace_id:
        return ""
    return (
        f"\n\n## Current Trace Context\n"
        f"The user is viewing trace_id: {ctx.deps.current_trace_id}. "
        f"Use this trace_id when they ask about 'this trace' or 'current trace'."
    )


def _build_single_span_context(span: dict[str, str]) -> str:
    """Build context string for a single selected span."""
    parts = [
        "\n\n## Active Span Context",
        "The user has selected a specific span from Logfire:",
        f"- trace_id: {span.get('trace_id', 'unknown')}",
        f"- span_id: {span.get('span_id', 'unknown')}",
    ]
    if span.get("span_name"):
        parts.append(f"- span_name: {span['span_name']}")
    if span.get("otel_scope_name"):
        parts.append(f"- otel_scope_name: {span['otel_scope_name']}")
    parts.extend(
        [
            "",
            "When the user asks about 'this span', 'this request', 'this call', or 'what happened here', "
            "use these identifiers to query the specific span.",
        ]
    )
    return "\n".join(parts)


def _build_multi_span_context(spans: list[dict[str, str]]) -> str:
    """Build context string for multiple selected spans."""
    parts = [
        "\n\n## Selected Spans for Comparison",
        f"The user has selected {len(spans)} spans from Logfire for analysis/comparison:",
        "",
    ]
    for i, span in enumerate(spans, 1):
        span_info = f"**Span {i}:**"
        span_info += f" trace_id={span.get('trace_id', 'unknown')}"
        span_info += f", span_id={span.get('span_id', 'unknown')}"
        if span.get("span_name"):
            span_info += f", name={span['span_name']}"
        if span.get("otel_scope_name"):
            span_info += f", scope={span['otel_scope_name']}"
        parts.append(span_info)
    parts.extend(
        [
            "",
            "When the user asks to 'compare these', 'analyze these spans', or 'what's different', "
            "use ALL of the above span identifiers to query and compare them. "
            "Show differences in timing, attributes, errors, or any other relevant metrics.",
        ]
    )
    return "\n".join(parts)


def _build_span_context(ctx: RunContext[Deps]) -> str:
    """Add span contexts when user has selected spans in Logfire."""
    if not ctx.deps.span_contexts:
        return ""
    spans = ctx.deps.span_contexts
    if len(spans) == 1:
        return _build_single_span_context(spans[0])
    return _build_multi_span_context(spans)


def _build_project_context(ctx: RunContext[Deps]) -> str:
    """Add project context to system prompt."""
    if not ctx.deps.project_name:
        return ""
    envs = ", ".join(ctx.deps.selected_environments) if ctx.deps.selected_environments else "All"
    region = ctx.deps.logfire_data_region or DEFAULT_DATA_REGION
    logfire_base_url = f"https://logfire-{region}.pydantic.dev"
    logfire_project_path = ctx.deps.current_project or ctx.deps.project_name
    return (
        f"\n\n## Current Project Context\n"
        f"- **Project:** {ctx.deps.project_name}\n"
        f"- **Logfire Path:** {logfire_project_path}\n"
        f"- **Data Region:** {region.upper()}\n"
        f"- **Logfire Base URL:** {logfire_base_url}\n"
        f"- **Selected Environments:** {envs}\n\n"
        f"When citing trace IDs, you can build links like: "
        f"`{logfire_base_url}/{logfire_project_path}?q=trace_id='<trace_id>'`"
    )


def _build_custom_instructions(ctx: RunContext[Deps]) -> str:
    """Add user's custom instructions to the system prompt."""
    if not ctx.deps.custom_instructions:
        return ""
    return (
        f"\n\n## User Custom Instructions\n"
        f"The user has provided the following custom instructions that you MUST follow:\n"
        f"{ctx.deps.custom_instructions}"
    )


async def _build_schema_context(ctx: RunContext[Deps]) -> str:
    """Inject database schema from Logfire API into the system prompt."""
    if not ctx.deps.logfire_read_token:
        return ""
    data_region = ctx.deps.logfire_data_region or DEFAULT_DATA_REGION
    schema_sql = await _get_schema_cached(ctx.deps.logfire_read_token, data_region)
    if not schema_sql:
        return ""
    return f"\n\n## Database Schema (from Logfire API)\n\n```sql\n{schema_sql}\n```"


def _build_environment_context(ctx: RunContext[Deps]) -> str:
    """Add environment filter context for SQL queries."""
    if not ctx.deps.selected_environments:
        return ""
    envs = ctx.deps.selected_environments
    if len(envs) == 1:
        return (
            f"\n\n## Environment Filter (CRITICAL)\n"
            f"User is filtering by environment '{envs[0]}'. "
            f"You MUST add `WHERE deployment_environment = '{envs[0]}'` to ALL queries."
        )
    env_list = ", ".join(f"'{e}'" for e in envs)
    return (
        f"\n\n## Environment Filter (CRITICAL)\n"
        f"User is filtering by environments {envs}. "
        f"You MUST add `WHERE deployment_environment IN ({env_list})` to ALL queries."
    )


def _build_time_range_context(ctx: RunContext[Deps]) -> str:
    """Add Logfire UI time range context for SQL queries."""
    if not ctx.deps.logfire_time_range:
        return ""
    tr = ctx.deps.logfire_time_range
    if tr.get("type") == "relative":
        return (
            f"\n\n## Active Time Range\n"
            f"User is viewing Logfire UI with time range: last {tr.get('last', '1h')}. "
            f"Use this as the default time filter unless user specifies otherwise."
        )
    if tr.get("type") == "absolute":
        return (
            f"\n\n## Active Time Range\n"
            f"User is viewing custom time range: {tr.get('since', '')} to {tr.get('until', '')}. "
            f"Use these timestamps for filtering unless user specifies otherwise."
        )
    return ""


class LogfireAgent:
    """Logfire agent for trace analysis.

    AI-powered debugging assistant with text-to-SQL capabilities
    for analyzing telemetry data from Pydantic Logfire.
    Supports multiple LLM providers (OpenAI, OpenRouter, Pydantic AI Gateway).
    """

    DEFAULT_TEMPERATURE = 0.3

    def __init__(
        self,
        temperature: float | None = None,
    ):
        self.temperature = temperature if temperature is not None else self.DEFAULT_TEMPERATURE
        self._agent: Agent[Deps, str] | None = None
        self._cache_key: tuple[str, str, str] | None = None

    @staticmethod
    def _create_model(
        provider: LLMProvider,
        model_id: str,
        api_key: str,
    ) -> OpenAIChatModel | OpenRouterModel | str:
        """Create the appropriate model based on provider.

        Args:
            provider: The LLM provider to use.
            model_id: The model ID (e.g., "gpt-4.1" or "anthropic/claude-sonnet-4").
            api_key: API key for the provider.

        Returns:
            Configured model instance or model string for gateway.

        Raises:
            ValueError: If provider is not supported.
        """
        if provider == LLMProvider.OPENAI:
            return OpenAIChatModel(
                model_id,
                provider=OpenAIProvider(api_key=api_key),
            )
        elif provider == LLMProvider.OPENROUTER:
            return OpenRouterModel(
                model_id,
                provider=OpenRouterProvider(api_key=api_key),
            )
        elif provider == LLMProvider.PYDANTIC_AI_GATEWAY:
            # Pydantic AI Gateway reads API key from env var (no provider class available)
            os.environ["PYDANTIC_AI_GATEWAY_API_KEY"] = api_key
            return model_id
        else:
            raise ValueError(f"Unsupported LLM provider: {provider}")

    def _create_agent(
        self,
        provider: LLMProvider,
        model_id: str,
        api_key: str,
    ) -> Agent[Deps, str]:
        """Create and configure the PydanticAI agent.

        Args:
            provider: The LLM provider to use.
            model_id: The model ID.
            api_key: API key for the provider.
        """
        model = self._create_model(provider, model_id, api_key)

        agent = Agent[Deps, str](
            model=model,
            model_settings=ModelSettings(temperature=self.temperature),
            system_prompt=LOGFIRE_SYSTEM_PROMPT,
        )

        agent.system_prompt(_build_user_time_context)
        agent.system_prompt(_build_trace_context)
        agent.system_prompt(_build_span_context)
        agent.system_prompt(_build_project_context)
        agent.system_prompt(_build_custom_instructions)
        agent.system_prompt(_build_schema_context)
        agent.system_prompt(_build_environment_context)
        agent.system_prompt(_build_time_range_context)

        agent.tool(execute_sql)
        agent.tool_plain(generate_chart)

        return agent

    def get_agent(
        self,
        provider: LLMProvider,
        model_id: str,
        api_key: str,
    ) -> Agent[Deps, str]:
        """Get or create agent for the given provider, model, and API key.

        Args:
            provider: The LLM provider to use.
            model_id: The model ID.
            api_key: API key for the provider.

        Returns:
            Configured agent instance.
        """
        cache_key = (provider.value, model_id, api_key)

        if self._agent is None or self._cache_key != cache_key:
            self._agent = self._create_agent(provider, model_id, api_key)
            self._cache_key = cache_key
            logger.info(f"Created new agent: provider={provider.value}, model={model_id}")
        return self._agent

    @property
    def agent(self) -> Agent[Deps, str]:
        """Get cached agent instance (requires get_agent to be called first)."""
        if self._agent is None:
            raise RuntimeError(
                "Agent not initialized. Call get_agent(api_key) first, "
                "or use agent.iter() with deps containing openai_api_key."
            )
        return self._agent

    async def run(
        self,
        user_input: str,
        history: list[dict[str, str]] | None = None,
        deps: Deps | None = None,
    ) -> tuple[str, list[Any], Deps]:
        """Run agent and return the output along with tool call events.

        Args:
            user_input: User's message.
            history: Conversation history as list of {"role": "...", "content": "..."}.
            deps: Optional dependencies. If not provided, a new Deps will be created.

        Returns:
            Tuple of (output_text, tool_events, deps).
        """
        model_history: list[ModelRequest | ModelResponse] = []

        for msg in history or []:
            if msg["role"] == "user":
                model_history.append(ModelRequest(parts=[UserPromptPart(content=msg["content"])]))
            elif msg["role"] == "assistant":
                model_history.append(ModelResponse(parts=[TextPart(content=msg["content"])]))
            elif msg["role"] == "system":
                model_history.append(ModelRequest(parts=[SystemPromptPart(content=msg["content"])]))

        agent_deps = deps if deps is not None else Deps()

        logger.info(f"Running Logfire agent with user input: {user_input[:100]}...")
        result = await self.agent.run(user_input, deps=agent_deps, message_history=model_history)

        tool_events: list[Any] = []
        for message in result.all_messages():
            if hasattr(message, "parts"):
                for part in message.parts:
                    if hasattr(part, "tool_name"):
                        tool_events.append(part)

        logger.info(f"Logfire agent run complete. Output length: {len(result.output)} chars")

        return result.output, tool_events, agent_deps


def get_logfire_agent() -> LogfireAgent:
    """Factory function to create a LogfireAgent.

    Returns:
        Configured LogfireAgent instance for Logfire analysis.
    """
    return LogfireAgent()
