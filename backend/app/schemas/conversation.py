from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.schemas.base import BaseSchema, TimestampSchema


class ToolCallBase(BaseSchema):
    """Base tool call schema."""

    tool_call_id: str = Field(..., description="External tool call ID from AI framework")
    tool_name: str = Field(..., max_length=100, description="Name of the tool called")
    args: dict = Field(default_factory=dict, description="Tool arguments")


class ToolCallCreate(ToolCallBase):
    """Schema for creating a tool call record."""

    started_at: datetime | None = Field(default=None, description="When the tool call started")


class ToolCallComplete(BaseSchema):
    """Schema for completing a tool call."""

    result: str = Field(..., description="Tool execution result")
    completed_at: datetime | None = Field(default=None, description="When the tool call completed")
    success: bool = Field(default=True, description="Whether the tool call succeeded")


class ToolCallRead(ToolCallBase):
    """Schema for reading a tool call (API response)."""

    id: UUID
    message_id: UUID
    result: str | None = None
    status: Literal["pending", "running", "completed", "failed"] = "pending"
    started_at: datetime
    completed_at: datetime | None = None
    duration_ms: int | None = None
    chart_url: str | None = Field(default=None, description="URL to access generated chart if any")

    @model_validator(mode="before")
    @classmethod
    def compute_chart_url(cls, data: Any) -> Any:
        """Compute chart_url from chart_artifacts relationship if present."""
        # Handle SQLAlchemy model input
        if hasattr(data, "chart_artifacts"):
            chart_artifacts = data.chart_artifacts
            if chart_artifacts and len(chart_artifacts) > 0:
                # Get the first chart artifact and build URL
                chart = chart_artifacts[0]
                chart_id = chart.id
                # Return a dict with the computed chart_url
                result = {
                    "id": data.id,
                    "message_id": data.message_id,
                    "tool_call_id": data.tool_call_id,
                    "tool_name": data.tool_name,
                    "args": data.args,
                    "result": data.result,
                    "status": data.status,
                    "started_at": data.started_at,
                    "completed_at": data.completed_at,
                    "duration_ms": data.duration_ms,
                    "chart_url": f"/api/v1/charts/{chart_id}",
                }
                return result
        return data


class AttachmentRead(BaseSchema):
    """Schema for reading an attachment."""

    id: UUID
    filename: str
    content_type: str
    file_size: int
    url: str = Field(default="", description="URL to access the file")

    @model_validator(mode="before")
    @classmethod
    def compute_url(cls, data: Any) -> Any:
        """Compute URL from storage_path."""
        if hasattr(data, "storage_path"):
            import base64

            encoded_path = base64.urlsafe_b64encode(data.storage_path.encode()).decode()
            return {
                "id": data.id,
                "filename": data.filename,
                "content_type": data.content_type,
                "file_size": data.file_size,
                "url": f"/api/v1/attachments/file/{encoded_path}",
            }
        return data


class MessageSegmentRead(BaseSchema):
    """Schema for reading a message segment.

    Segments preserve the exact order of text and tool calls from streaming,
    so that loaded conversations look the same as during live streaming.
    """

    id: UUID
    sequence: int = Field(..., description="Order within the message (0, 1, 2, ...)")
    segment_type: Literal["text", "tool_call"] = Field(..., description="Type of segment")
    content: str | None = Field(default=None, description="Text content (for text segments)")
    tool_call_id: UUID | None = Field(
        default=None, description="Tool call reference (for tool_call segments)"
    )


class MessageBase(BaseSchema):
    """Base message schema."""

    role: Literal["user", "assistant", "system"] = Field(..., description="Message role")
    content: str = Field(..., description="Message content")


class MessageCreate(MessageBase):
    """Schema for creating a message."""

    model_name: str | None = Field(default=None, max_length=100, description="AI model used")
    tokens_used: int | None = Field(default=None, ge=0, description="Token count")


class MessageRead(MessageBase, TimestampSchema):
    """Schema for reading a message (API response).

    If segments are present, they should be used for rendering instead of
    the flat tool_calls list. Segments preserve the exact order from streaming.
    """

    id: UUID
    conversation_id: UUID
    model_name: str | None = None
    tokens_used: int | None = None
    tool_calls: list[ToolCallRead] = Field(default_factory=list)
    segments: list[MessageSegmentRead] = Field(
        default_factory=list,
        description="Ordered segments (text and tool_call refs) for structured rendering",
    )
    attachments: list[AttachmentRead] = Field(
        default_factory=list, description="Files/images attached to this message"
    )


class MessageReadSimple(MessageBase, TimestampSchema):
    """Simplified message schema without tool calls."""

    id: UUID
    conversation_id: UUID
    model_name: str | None = None
    tokens_used: int | None = None


class ConversationBase(BaseSchema):
    """Base conversation schema."""

    title: str | None = Field(default=None, max_length=255, description="Conversation title")


class ConversationCreate(ConversationBase):
    """Schema for creating a conversation."""

    user_id: UUID | None = Field(default=None, description="Owner user ID")
    project_id: UUID | None = Field(default=None, description="Project ID")


class ConversationStart(BaseSchema):
    """Schema for starting a new conversation with a project."""

    project_id: UUID = Field(..., description="Project to use for this conversation")
    title: str | None = Field(default=None, max_length=255)


class ConversationUpdate(BaseSchema):
    """Schema for updating a conversation."""

    title: str | None = Field(default=None, max_length=255)
    is_archived: bool | None = None
    is_pinned: bool | None = None


class ConversationRead(ConversationBase, TimestampSchema):
    """Schema for reading a conversation (API response)."""

    id: UUID
    user_id: UUID | None = None
    project_id: UUID | None = None
    project_name: str | None = None
    is_archived: bool = False
    is_pinned: bool = False
    search_snippet: str | None = Field(
        default=None, description="Snippet of matching message content when searching"
    )

    @model_validator(mode="before")
    @classmethod
    def extract_project_name(cls, data: Any) -> Any:
        """Extract project_name from project relationship if present."""
        if isinstance(data, dict):
            return data
        # Check if project is loaded without triggering lazy load
        from sqlalchemy.orm.attributes import instance_state

        state = instance_state(data)
        project_loaded = "project" in state.dict
        messages_loaded = "messages" in state.dict

        if project_loaded and data.project is not None:
            result = {
                "id": data.id,
                "user_id": data.user_id,
                "project_id": data.project_id,
                "project_name": data.project.name,
                "title": data.title,
                "is_archived": data.is_archived,
                "is_pinned": data.is_pinned,
                "created_at": data.created_at,
                "updated_at": data.updated_at,
            }
            # Preserve messages if loaded (for ConversationReadWithMessages)
            if messages_loaded:
                result["messages"] = data.messages
            return result
        return data


class ConversationReadWithMessages(ConversationRead):
    """Conversation with all messages."""

    messages: list[MessageRead] = Field(default_factory=list)


class ConversationList(BaseSchema):
    """Schema for listing conversations."""

    items: list[ConversationRead]
    total: int


class MessageList(BaseSchema):
    """Schema for listing messages."""

    items: list[MessageReadSimple]
    total: int


class ConversationWithLatestMessage(ConversationRead):
    """Conversation with its latest message for list views."""

    latest_message: MessageReadSimple | None = None
    message_count: int = 0
