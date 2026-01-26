import json
import logging
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from pydantic_ai import (
    Agent,
    FinalResultEvent,
    FunctionToolCallEvent,
    FunctionToolResultEvent,
    PartDeltaEvent,
    PartStartEvent,
    TextPartDelta,
    ToolCallPartDelta,
)
from pydantic_ai.messages import (
    BinaryContent,
    ModelRequest,
    ModelResponse,
    SystemPromptPart,
    TextPart,
    UserPromptPart,
)
from pydantic_ai_todo import Todo, create_todo_toolset

from app.agents.assistant import CallbackTodoStorage, Deps, get_logfire_agent
from app.agents.models import LLMProvider, get_default_model, get_model_by_id
from app.api.deps import get_current_user_ws
from app.clients.redis import RedisClient
from app.db.models.chart_artifact import ChartArtifact
from app.db.models.project import UserProject
from app.db.models.user import User
from app.db.session import get_db_context
from app.schemas.conversation import (
    ConversationUpdate,
    MessageCreate,
    ToolCallComplete,
    ToolCallCreate,
)
from app.services.attachment import AttachmentService
from app.services.conversation import ConversationService
from app.services.project import ProjectService

logger = logging.getLogger(__name__)

MAX_TITLE_LENGTH = 50

router = APIRouter()


class AgentConnectionManager:
    """WebSocket connection manager for Logfire agent."""

    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        """Accept and store a new WebSocket connection."""
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"Logfire WebSocket connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket connection."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        logger.info(f"Logfire WebSocket disconnected. Total: {len(self.active_connections)}")

    async def send_event(self, websocket: WebSocket, event_type: str, data: Any) -> bool:
        """Send a JSON event to a specific WebSocket client."""
        try:
            await websocket.send_json({"type": event_type, "data": data})
            return True
        except (WebSocketDisconnect, RuntimeError):
            return False


manager = AgentConnectionManager()


def _get_api_key_for_provider(
    user: User,
    provider: LLMProvider,
) -> str | None:
    """Get API key for the given provider from user profile."""
    key_map = {
        LLMProvider.OPENAI: user.openai_api_key,
        LLMProvider.OPENROUTER: user.openrouter_api_key,
        LLMProvider.PYDANTIC_AI_GATEWAY: user.pydantic_ai_gateway_key,
    }
    return key_map.get(provider)


def _get_provider_name(provider: LLMProvider) -> str:
    """Get human-readable provider name for error messages."""
    names = {
        LLMProvider.OPENAI: "OpenAI",
        LLMProvider.OPENROUTER: "OpenRouter",
        LLMProvider.PYDANTIC_AI_GATEWAY: "Pydantic AI Gateway",
    }
    return names.get(provider, str(provider))


async def _get_redis_from_websocket(websocket: WebSocket) -> RedisClient | None:
    """Try to get Redis client from app state."""
    try:
        return websocket.app.state.redis
    except AttributeError:
        return None


def _build_model_history(
    conversation_history: list[dict[str, str]],
) -> list[ModelRequest | ModelResponse]:
    """Convert conversation history to pydantic-ai message format."""
    model_history: list[ModelRequest | ModelResponse] = []
    for msg in conversation_history:
        if msg["role"] == "user":
            model_history.append(ModelRequest(parts=[UserPromptPart(content=msg["content"])]))
        elif msg["role"] == "assistant":
            model_history.append(ModelResponse(parts=[TextPart(content=msg["content"])]))
        elif msg["role"] == "system":
            model_history.append(ModelRequest(parts=[SystemPromptPart(content=msg["content"])]))
    return model_history


def _build_prompt_with_attachments(
    user_message: str,
    attachments_data: list[dict[str, Any]],
) -> str | list[str | BinaryContent]:
    """Build prompt with text and attachments."""
    prompt_parts: list[str | BinaryContent] = []

    if user_message:
        prompt_parts.append(user_message)

    for att_data in attachments_data:
        storage_path = att_data.get("storage_path")
        content_type = att_data.get("content_type", "")
        filename = att_data.get("filename", "unknown")

        if not storage_path:
            continue

        file_path = Path(storage_path)
        if not file_path.exists():
            continue

        file_content = file_path.read_bytes()

        if content_type.startswith("image/"):
            prompt_parts.append(BinaryContent(data=file_content, media_type=content_type))
        elif content_type in ("text/plain", "text/markdown"):
            try:
                text_content = file_content.decode("utf-8")
                prompt_parts.append(
                    f"\n\n--- Content of {filename} ---\n{text_content}\n--- End of {filename} ---"
                )
            except UnicodeDecodeError:
                prompt_parts.append(f"\n[Unable to read {filename}: encoding error]")
        elif content_type == "application/pdf":
            prompt_parts.append(
                f"\n[PDF file attached: {filename} ({att_data.get('file_size', 0)} bytes)]"
            )

    if len(prompt_parts) == 0:
        return ""
    if len(prompt_parts) == 1 and isinstance(prompt_parts[0], str):
        return prompt_parts[0]
    return prompt_parts


def _truncate_title(message: str) -> str:
    """Truncate message to create conversation title."""
    title = message[:MAX_TITLE_LENGTH]
    if len(message) > MAX_TITLE_LENGTH:
        title = title.rsplit(" ", 1)[0] + "..."
    return title


async def _save_tool_calls_and_segments(
    db,
    conv_service: ConversationService,
    assistant_msg,
    tool_calls_to_save: list[dict],
    segments_to_save: list[dict],
) -> None:
    """Save tool calls and message segments to database."""
    tool_call_id_map: dict[str, UUID] = {}

    for tc in tool_calls_to_save:
        tool_call = await conv_service.start_tool_call(
            assistant_msg.id,
            ToolCallCreate(
                tool_call_id=tc["tool_call_id"],
                tool_name=tc["tool_name"],
                args=tc["args"],
                started_at=tc["started_at"],
            ),
        )
        tool_call_id_map[tc["tool_call_id"]] = tool_call.id

        if tc["result"] is not None:
            await conv_service.complete_tool_call(
                tool_call.id,
                ToolCallComplete(
                    result=tc["result"],
                    completed_at=tc["completed_at"],
                    success=tc["success"],
                ),
            )

            if tc["tool_name"] == "generate_chart":
                await _link_chart_to_tool_call(db, tc, tool_call.id)

    if segments_to_save:
        db_segments = []
        for seg in segments_to_save:
            if seg["type"] == "text":
                db_segments.append(
                    {
                        "segment_type": "text",
                        "content": seg["content"],
                        "tool_call_id": None,
                    }
                )
            elif seg["type"] == "tool_call":
                tc_uuid = tool_call_id_map.get(seg["tool_call_id"])
                if tc_uuid:
                    db_segments.append(
                        {
                            "segment_type": "tool_call",
                            "content": None,
                            "tool_call_id": tc_uuid,
                        }
                    )

        if db_segments:
            await conv_service.create_message_segments(assistant_msg.id, db_segments)
            logger.info(f"Saved {len(db_segments)} message segments")


async def _link_chart_to_tool_call(db, tc: dict, tool_call_id: UUID) -> None:
    """Link chart artifact to tool call if applicable."""
    try:
        result_data = json.loads(tc["result"])
        chart_id = result_data.get("chart_id")
        if not chart_id:
            return

        logger.info(f"Linking chart {chart_id} to tool_call {tool_call_id}")
        chart = await db.get(ChartArtifact, UUID(chart_id))
        if chart:
            chart.tool_call_id = tool_call_id
            db.add(chart)
            logger.info(f"Chart {chart_id} linked successfully")
        else:
            logger.warning(f"Chart {chart_id} not found in DB")
    except (json.JSONDecodeError, KeyError, ValueError) as e:
        logger.warning(f"Failed to link chart: {e}, result: {tc['result'][:200]}")


@router.websocket("/ws/pydra")
async def logfire_websocket(
    websocket: WebSocket,
    user: User = Depends(get_current_user_ws),
) -> None:
    """WebSocket endpoint for Logfire AI agent with trace analysis.

    API keys (openai_api_key, logfire_read_token) are read from the
    authenticated user's profile in the database.

    Expected input message format:
    {
        "type": "chat" | "select_environments" | "refresh_environments",
        "message": "user message here",  // for chat type
        "conversation_id": "optional-uuid-of-existing-conversation",
        "history": [{"role": "user|assistant|system", "content": "..."}],
        "context": {
            "logfire_data_region": "us" | "eu",
            "trace_id": "optional-32-char-hex-trace-id",
            "project": "optional-org/project-name",
            "logfire_read_token": "optional-override-token"
        },
        "data": {
            "environments": ["production"]  // for select_environments type
        }
    }

    Server sends:
    - On connect: {"type": "environments", "data": {"environments": [...], "cached": bool, "selected": []}}
    - On select_environments: {"type": "environments_updated", "data": {"selected": [...]}}
    - On refresh_environments: {"type": "environments", "data": {...}}

    Requirements:
    - User must have openai_api_key set in their profile settings
    - User must have logfire_read_token set for Logfire queries to work
    """

    await manager.connect(websocket)

    conversation_history: list[dict[str, str]] = []
    current_conversation_id: UUID | None = None
    current_project: UserProject | None = None

    redis_client = await _get_redis_from_websocket(websocket)

    try:
        while True:
            data = await websocket.receive_json()

            # Handle chat messages
            user_message = data.get("message", "")
            conversation_id_str = data.get("conversation_id")

            if "history" in data:
                conversation_history = data["history"]

            # Extract context from message
            context = data.get("context", {})

            # Get environments from message (sent by frontend)
            message_environments = data.get("environments", [])

            if not user_message:
                await manager.send_event(websocket, "error", {"message": "Empty message"})
                continue

            # Get model selection from message (or use default)
            requested_model_id = data.get("model")
            requested_provider = data.get("provider")

            # Determine which providers are available
            has_openai = bool(user.openai_api_key)
            has_openrouter = bool(user.openrouter_api_key)
            has_gateway = bool(user.pydantic_ai_gateway_key)

            # Check that at least one provider is configured
            if not has_openai and not has_openrouter and not has_gateway:
                await manager.send_event(
                    websocket,
                    "error",
                    {
                        "message": "No LLM API key configured. "
                        "Please add an OpenAI, OpenRouter, or Pydantic AI Gateway API key in extension settings."
                    },
                )
                continue

            # Resolve model and provider
            if requested_model_id and requested_provider:
                # Use explicitly requested model
                model_info = get_model_by_id(requested_model_id)
                if not model_info:
                    await manager.send_event(
                        websocket,
                        "error",
                        {"message": f"Unknown model: {requested_model_id}"},
                    )
                    continue
                provider = LLMProvider(requested_provider)
            else:
                # Use default model based on available providers
                model_info = get_default_model(
                    has_openai=has_openai, has_openrouter=has_openrouter, has_gateway=has_gateway
                )
                if not model_info:
                    await manager.send_event(
                        websocket,
                        "error",
                        {"message": "No default model available. Please configure an API key."},
                    )
                    continue
                provider = model_info.provider

            # Get the appropriate API key for the provider
            api_key = _get_api_key_for_provider(user, provider)
            if not api_key:
                provider_name = _get_provider_name(provider)
                await manager.send_event(
                    websocket,
                    "error",
                    {
                        "message": f"{provider_name} API key required for this model. Please configure it in settings."
                    },
                )
                continue

            # Handle conversation and project
            try:
                async with get_db_context() as db:
                    conv_service = ConversationService(db)
                    project_service = ProjectService(db, redis_client=redis_client)

                    # Get or create conversation with project
                    if conversation_id_str:
                        current_conversation_id = UUID(conversation_id_str)
                        # Load existing conversation's project
                        if current_project is None:
                            existing_conv = await conv_service.get_conversation(
                                current_conversation_id
                            )
                            if existing_conv.project_id:
                                current_project = await project_service.get_project(
                                    existing_conv.project_id,
                                    include_environments=True,
                                )
                    elif current_conversation_id is None:
                        # Create new conversation - project is required
                        project_id_str = data.get("project_id")

                        if project_id_str:
                            current_project = await project_service.get_project(
                                UUID(project_id_str),
                                user_id=user.id,
                                include_environments=True,
                            )
                        else:
                            # Get default project
                            current_project = await project_service.get_default_project(user.id)

                        if not current_project:
                            await manager.send_event(
                                websocket,
                                "error",
                                {
                                    "message": "No project configured. "
                                    "Please add a project in Settings → Projects."
                                },
                            )
                            continue

                        # Create conversation with project
                        conversation = await conv_service.create_conversation_for_project(
                            user_id=user.id,
                            project_id=current_project.id,
                        )

                        current_conversation_id = conversation.id
                        await manager.send_event(
                            websocket,
                            "conversation_created",
                            {
                                "conversation_id": str(current_conversation_id),
                                "project_id": str(current_project.id),
                            },
                        )

                    # Save user message
                    user_msg = await conv_service.add_message(
                        current_conversation_id,
                        MessageCreate(role="user", content=user_message),
                    )

                    # Save attachments if any
                    attachments_data = data.get("attachments", [])
                    if attachments_data:
                        attachment_service = AttachmentService(db)
                        for att_data in attachments_data:
                            await attachment_service.create_attachment_for_message(
                                message_id=user_msg.id,
                                filename=att_data["filename"],
                                content_type=att_data["content_type"],
                                file_size=att_data["file_size"],
                                storage_path=att_data["storage_path"],
                            )

                    # Auto-update conversation title from user message
                    await conv_service.update_conversation(
                        current_conversation_id,
                        ConversationUpdate(title=_truncate_title(user_message)),
                    )

                    await db.commit()
            except Exception as e:
                logger.warning(f"Failed to save conversation: {e}")

            # Require project for Logfire queries
            if not current_project:
                await manager.send_event(
                    websocket,
                    "error",
                    {
                        "message": "No project configured for this conversation. "
                        "Please start a new chat with a project selected."
                    },
                )
                continue

            # Create callback to send TODO updates to frontend
            async def on_todos_update(todos: list[Todo]) -> None:
                todos_data = [
                    {"content": t.content, "status": t.status, "active_form": t.active_form}
                    for t in todos
                ]
                await manager.send_event(websocket, "todos_update", {"todos": todos_data})

            todo_storage = CallbackTodoStorage(on_update=on_todos_update)
            todo_toolset = create_todo_toolset(storage=todo_storage)
            project_memory_enabled = data.get("project_memory_enabled", False)

            # Create deps from project
            deps = Deps.from_project(
                user_id=str(user.id),
                user_name=user.full_name,
                openai_api_key=user.openai_api_key,
                openrouter_api_key=user.openrouter_api_key,
                pydantic_ai_gateway_key=user.pydantic_ai_gateway_key,
                project_name=current_project.name,
                logfire_read_token=current_project.logfire_read_token,
                logfire_data_region=current_project.logfire_data_region,
                environments=message_environments if message_environments else None,
                model_id=model_info.id,
                custom_instructions=user.custom_instructions,
                theme=context.get("theme", "dark"),
                current_trace_id=context.get("trace_id"),
                current_project=context.get("project"),
                user_current_time=context.get("user_current_time"),
                user_timezone=context.get("user_timezone"),
                logfire_time_range=context.get("logfire_time_range"),
                span_contexts=context.get("span_contexts"),
                conversation_id=str(current_conversation_id) if current_conversation_id else None,
                project_memory_enabled=project_memory_enabled,
            )

            await manager.send_event(websocket, "user_prompt", {"content": user_message})

            try:
                logfire_agent = get_logfire_agent()
                logfire_agent.get_agent(provider, model_info.id, api_key)

                model_history = _build_model_history(conversation_history)
                attachments_data = data.get("attachments", [])
                final_prompt = _build_prompt_with_attachments(user_message, attachments_data)

                tool_calls_to_save: list[dict] = []
                segments_to_save: list[dict] = []
                current_text_accumulator: str = ""

                async with logfire_agent.agent.iter(
                    final_prompt,
                    deps=deps,
                    message_history=model_history,
                    toolsets=[todo_toolset],
                ) as agent_run:
                    async for node in agent_run:
                        if Agent.is_user_prompt_node(node):
                            # Only send text content, not binary (BinaryContent is not JSON serializable)
                            prompt_for_ws = node.user_prompt
                            if isinstance(prompt_for_ws, list):
                                # Extract only string parts for WebSocket
                                prompt_for_ws = " ".join(
                                    p for p in prompt_for_ws if isinstance(p, str)
                                )
                            await manager.send_event(
                                websocket,
                                "user_prompt_processed",
                                {
                                    "prompt": prompt_for_ws
                                    if isinstance(prompt_for_ws, str)
                                    else str(prompt_for_ws)
                                },
                            )

                        elif Agent.is_model_request_node(node):
                            await manager.send_event(websocket, "model_request_start", {})

                            async with node.stream(agent_run.ctx) as request_stream:
                                async for event in request_stream:
                                    if isinstance(event, PartStartEvent):
                                        await manager.send_event(
                                            websocket,
                                            "part_start",
                                            {
                                                "index": event.index,
                                                "part_type": type(event.part).__name__,
                                            },
                                        )
                                        if isinstance(event.part, TextPart) and event.part.content:
                                            # Accumulate text for segment tracking
                                            current_text_accumulator += event.part.content
                                            await manager.send_event(
                                                websocket,
                                                "text_delta",
                                                {
                                                    "index": event.index,
                                                    "content": event.part.content,
                                                },
                                            )

                                    elif isinstance(event, PartDeltaEvent):
                                        if isinstance(event.delta, TextPartDelta):
                                            # Accumulate text for segment tracking
                                            current_text_accumulator += event.delta.content_delta
                                            await manager.send_event(
                                                websocket,
                                                "text_delta",
                                                {
                                                    "index": event.index,
                                                    "content": event.delta.content_delta,
                                                },
                                            )
                                        elif isinstance(event.delta, ToolCallPartDelta):
                                            await manager.send_event(
                                                websocket,
                                                "tool_call_delta",
                                                {
                                                    "index": event.index,
                                                    "args_delta": event.delta.args_delta,
                                                },
                                            )

                                    elif isinstance(event, FinalResultEvent):
                                        await manager.send_event(
                                            websocket,
                                            "final_result_start",
                                            {"tool_name": event.tool_name},
                                        )

                        elif Agent.is_call_tools_node(node):
                            # Save accumulated text as a segment before tool calls
                            if current_text_accumulator.strip():
                                segments_to_save.append(
                                    {
                                        "type": "text",
                                        "content": current_text_accumulator,
                                    }
                                )
                                current_text_accumulator = ""

                            await manager.send_event(websocket, "call_tools_start", {})

                            async with node.stream(agent_run.ctx) as handle_stream:
                                async for event in handle_stream:
                                    if isinstance(event, FunctionToolCallEvent):
                                        # Parse args - PydanticAI may return JSON string or dict
                                        args_value = event.part.args
                                        if isinstance(args_value, str):
                                            try:
                                                args_value = json.loads(args_value)
                                            except (json.JSONDecodeError, TypeError):
                                                args_value = {"raw": args_value}
                                        elif not isinstance(args_value, dict):
                                            args_value = {"raw": str(args_value)}

                                        # Track tool call for persistence
                                        tool_calls_to_save.append(
                                            {
                                                "tool_call_id": event.part.tool_call_id,
                                                "tool_name": event.part.tool_name,
                                                "args": args_value
                                                if isinstance(args_value, dict)
                                                else {},
                                                "started_at": datetime.now(UTC),
                                                "result": None,
                                                "completed_at": None,
                                                "success": True,
                                            }
                                        )

                                        # Track tool call as a segment
                                        segments_to_save.append(
                                            {
                                                "type": "tool_call",
                                                "tool_call_id": event.part.tool_call_id,
                                            }
                                        )

                                        await manager.send_event(
                                            websocket,
                                            "tool_call",
                                            {
                                                "tool_name": event.part.tool_name,
                                                "args": event.part.args,
                                                "tool_call_id": event.part.tool_call_id,
                                            },
                                        )

                                    elif isinstance(event, FunctionToolResultEvent):
                                        # Update tool call with result
                                        for tc in tool_calls_to_save:
                                            if tc["tool_call_id"] == event.tool_call_id:
                                                tc["result"] = str(event.result.content)
                                                tc["completed_at"] = datetime.now(UTC)
                                                tc["success"] = not getattr(
                                                    event.result, "is_error", False
                                                )
                                                break

                                        await manager.send_event(
                                            websocket,
                                            "tool_result",
                                            {
                                                "tool_call_id": event.tool_call_id,
                                                "content": str(event.result.content),
                                            },
                                        )

                        elif Agent.is_end_node(node) and agent_run.result is not None:
                            await manager.send_event(
                                websocket,
                                "final_result",
                                {"output": agent_run.result.output},
                            )

                # Save any remaining accumulated text as a final segment
                if current_text_accumulator.strip():
                    segments_to_save.append(
                        {
                            "type": "text",
                            "content": current_text_accumulator,
                        }
                    )
                    current_text_accumulator = ""

                # Update conversation history
                conversation_history.append({"role": "user", "content": user_message})
                if agent_run.result:
                    conversation_history.append(
                        {"role": "assistant", "content": agent_run.result.output}
                    )

                    # Save assistant message and tool calls to database
                    if current_conversation_id:
                        try:
                            async with get_db_context() as db:
                                conv_service = ConversationService(db)
                                assistant_msg = await conv_service.add_message(
                                    current_conversation_id,
                                    MessageCreate(
                                        role="assistant",
                                        content=agent_run.result.output,
                                    ),
                                )

                                await _save_tool_calls_and_segments(
                                    db,
                                    conv_service,
                                    assistant_msg,
                                    tool_calls_to_save,
                                    segments_to_save,
                                )

                                await db.commit()
                                logger.info(
                                    f"Saved assistant message with {len(tool_calls_to_save)} tool calls"
                                )
                        except Exception as e:
                            logger.exception(f"Failed to save assistant message: {e}")

                await manager.send_event(
                    websocket,
                    "complete",
                    {
                        "trace_id": deps.current_trace_id,
                        "project": deps.current_project,
                        "conversation_id": str(current_conversation_id)
                        if current_conversation_id
                        else None,
                    },
                )

            except WebSocketDisconnect:
                logger.info("Client disconnected during Logfire agent processing")
                break
            except Exception as e:
                logger.exception(f"Error processing Logfire agent request: {e}")
                await manager.send_event(websocket, "error", {"message": str(e)})

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket)
