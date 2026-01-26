"""Agent dependencies - separated to avoid circular imports."""

import asyncio
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from typing import Any

from pydantic_ai_todo import Todo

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
