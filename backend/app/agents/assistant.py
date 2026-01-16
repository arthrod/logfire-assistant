import asyncio
import logging
import os
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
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
from pydantic_ai_todo import Todo

from app.agents.models import LLMProvider
from app.agents.prompts.main_agent import LOGFIRE_SYSTEM_PROMPT
from app.agents.tools.chart_tool import generate_chart
from app.agents.tools.memory_search_tool import search_project_memory
from app.agents.tools.sql_query_tool import query_logfire_data

logger = logging.getLogger(__name__)

DEFAULT_THEME = "dark"
DEFAULT_DATA_REGION = "us"

TodoUpdateCallback = Callable[[list[Todo]], Awaitable[None]]


class CallbackTodoStorage:
    """Todo storage that triggers a callback when todos are updated."""

    def __init__(self, on_update: TodoUpdateCallback | None = None):
        self._todos: list[Todo] = []
        self._on_update = on_update

    @property
    def todos(self) -> list[Todo]:
        return self._todos

    @todos.setter
    def todos(self, value: list[Todo]) -> None:
        self._todos = value
        if self._on_update is None:
            return
        try:
            loop = asyncio.get_running_loop()
            task = loop.create_task(self._on_update(self._todos))
            task.add_done_callback(lambda t: t.exception() if not t.cancelled() else None)
        except RuntimeError:
            logger.debug("No running event loop, skipping todo callback")


@dataclass
class Deps:
    """Dependencies for the agent.

    These are passed to tools via RunContext.
    """

    user_id: str | None = None
    user_name: str | None = None
    custom_instructions: str | None = None
    # UI theme for chart generation (dark/light)
    theme: str = DEFAULT_THEME
    metadata: dict[str, Any] = field(default_factory=dict)
    # API keys (from user profile)
    openai_api_key: str | None = None
    openrouter_api_key: str | None = None
    pydantic_ai_gateway_key: str | None = None
    logfire_read_token: str | None = None
    logfire_data_region: str = DEFAULT_DATA_REGION
    # Logfire context
    current_trace_id: str | None = None
    current_project: str | None = None
    # User time context (from frontend)
    user_current_time: str | None = None
    user_timezone: str | None = None
    # Logfire UI time range (from URL: last="6h" or since/until)
    # Format: {"type": "relative", "last": "6h"} or {"type": "absolute", "since": "...", "until": "..."}
    logfire_time_range: dict[str, str] | None = None
    # Environment filter (selected by user in UI)
    selected_environments: list[str] | None = None
    # Span contexts (from Logfire UI - supports multi-select)
    # Format: [{"trace_id": "...", "span_id": "...", "span_name": "...", "otel_scope_name": "..."}, ...]
    span_contexts: list[dict[str, str]] | None = None
    # Chart generation context
    conversation_id: str | None = None
    tool_call_id: str | None = None
    # Project context (from user's configured project)
    project_name: str | None = None
    # Model context (for sub-agents like SQL agent)
    model_id: str | None = None
    # Project memory feature - enables searching across past conversations
    project_memory_enabled: bool = False

    @classmethod
    def from_project(
        cls,
        user_id: str,
        user_name: str | None,
        openai_api_key: str | None,
        project_name: str,
        logfire_read_token: str,
        logfire_data_region: str,
        environments: list[str] | None = None,
        model_id: str | None = None,
        custom_instructions: str | None = None,
        theme: str = DEFAULT_THEME,
        project_memory_enabled: bool = False,
        openrouter_api_key: str | None = None,
        pydantic_ai_gateway_key: str | None = None,
        **kwargs: Any,
    ) -> "Deps":
        """Create dependencies from a configured project."""
        return cls(
            user_id=user_id,
            user_name=user_name,
            custom_instructions=custom_instructions,
            theme=theme,
            openai_api_key=openai_api_key,
            openrouter_api_key=openrouter_api_key,
            pydantic_ai_gateway_key=pydantic_ai_gateway_key,
            logfire_read_token=logfire_read_token,
            logfire_data_region=logfire_data_region,
            selected_environments=environments,
            project_name=project_name,
            model_id=model_id,
            project_memory_enabled=project_memory_enabled,
            **kwargs,
        )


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


def _build_project_memory_context(ctx: RunContext[Deps]) -> str:
    """Add project memory instructions when enabled."""
    if not ctx.deps.project_memory_enabled:
        return ""
    return (
        "\n\n## Project Memory\n"
        "You have access to the user's past conversations in this project. "
        "Use the `search_project_memory` tool to find relevant context from previous sessions when:\n"
        "- The user refers to something discussed before\n"
        "- You need context about previous debugging sessions or analyses\n"
        "- The user asks about past findings or recommendations\n"
        "- Understanding historical context would help answer the current question\n\n"
        "When you find relevant past conversations, summarize the key findings and "
        "reference which conversation they came from."
    )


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
        agent.system_prompt(_build_project_memory_context)

        agent.tool(query_logfire_data)
        agent.tool(generate_chart)
        agent.tool(search_project_memory)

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
