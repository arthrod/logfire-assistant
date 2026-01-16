from datetime import datetime
from uuid import UUID

from sqlalchemy import exists, func, or_, select
from sqlalchemy import update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.conversation import Conversation, Message, MessageSegment, ToolCall


async def get_conversation_by_id(
    db: AsyncSession,
    conversation_id: UUID,
    *,
    include_messages: bool = False,
) -> Conversation | None:
    """Get conversation by ID, optionally with messages."""
    if include_messages:
        query = (
            select(Conversation)
            .options(
                selectinload(Conversation.project),
                selectinload(Conversation.messages)
                .selectinload(Message.tool_calls)
                .selectinload(ToolCall.chart_artifacts),
                # Also load segments for structured rendering
                selectinload(Conversation.messages).selectinload(Message.segments),
                # Load attachments for files/images
                selectinload(Conversation.messages).selectinload(Message.attachments),
            )
            .where(Conversation.id == conversation_id)
        )
        result = await db.execute(query)
        return result.scalar_one_or_none()
    # Load project even without messages
    query = (
        select(Conversation)
        .options(selectinload(Conversation.project))
        .where(Conversation.id == conversation_id)
    )
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_conversations_by_user(
    db: AsyncSession,
    user_id: UUID | None = None,
    *,
    skip: int = 0,
    limit: int = 50,
    include_archived: bool = False,
    project_id: UUID | None = None,
    search: str | None = None,
) -> list[Conversation]:
    """Get conversations for a user with pagination, filtering, and search.

    Args:
        db: Database session
        user_id: Filter by user ID
        skip: Pagination offset
        limit: Pagination limit
        include_archived: Include archived conversations
        project_id: Filter by project ID
        search: Search in conversation title and message content
    """
    query = select(Conversation).options(selectinload(Conversation.project))
    if user_id:
        query = query.where(Conversation.user_id == user_id)
    if not include_archived:
        query = query.where(Conversation.is_archived == False)  # noqa: E712
    if project_id:
        query = query.where(Conversation.project_id == project_id)
    if search:
        # Search in title OR in any message content
        search_pattern = f"%{search}%"
        message_exists = exists(
            select(Message.id)
            .where(Message.conversation_id == Conversation.id)
            .where(Message.content.ilike(search_pattern))
        )
        query = query.where(
            or_(
                Conversation.title.ilike(search_pattern),
                message_exists,
            )
        )
    # Order by pinned first, then by updated_at
    query = (
        query.order_by(Conversation.is_pinned.desc(), Conversation.updated_at.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def count_conversations(
    db: AsyncSession,
    user_id: UUID | None = None,
    *,
    include_archived: bool = False,
    project_id: UUID | None = None,
    search: str | None = None,
) -> int:
    """Count conversations for a user with optional filters."""
    query = select(func.count(Conversation.id))
    if user_id:
        query = query.where(Conversation.user_id == user_id)
    if not include_archived:
        query = query.where(Conversation.is_archived == False)  # noqa: E712
    if project_id:
        query = query.where(Conversation.project_id == project_id)
    if search:
        # Search in title OR in any message content
        search_pattern = f"%{search}%"
        message_exists = exists(
            select(Message.id)
            .where(Message.conversation_id == Conversation.id)
            .where(Message.content.ilike(search_pattern))
        )
        query = query.where(
            or_(
                Conversation.title.ilike(search_pattern),
                message_exists,
            )
        )
    result = await db.execute(query)
    return result.scalar() or 0


async def get_conversation_snippets(
    db: AsyncSession,
    conversation_ids: list[UUID],
    search: str | None = None,
    *,
    context_chars: int = 50,
    preview_length: int = 100,
) -> dict[UUID, str]:
    """Get snippets for conversations.

    If search is provided, finds the first message containing the search term
    and returns a snippet with context around the match.
    Otherwise, returns a preview of the last user message.

    Args:
        db: Database session
        conversation_ids: List of conversation IDs to get snippets for
        search: Optional search term to find
        context_chars: Number of characters to show before/after the match
        preview_length: Max length of preview when not searching

    Returns:
        Dict mapping conversation_id to snippet string
    """
    if not conversation_ids:
        return {}

    snippets: dict[UUID, str] = {}

    if search:
        # Search mode - find matching messages
        search_lower = search.lower()
        search_pattern = f"%{search}%"

        query = (
            select(Message.conversation_id, Message.content)
            .where(Message.conversation_id.in_(conversation_ids))
            .where(Message.content.ilike(search_pattern))
            .order_by(Message.conversation_id, Message.created_at)
        )
        result = await db.execute(query)
        rows = result.all()

        for conversation_id, content in rows:
            if conversation_id in snippets:
                continue

            content_lower = content.lower()
            match_pos = content_lower.find(search_lower)
            if match_pos == -1:
                continue

            start = max(0, match_pos - context_chars)
            end = min(len(content), match_pos + len(search) + context_chars)

            snippet = content[start:end]
            if start > 0:
                snippet = "..." + snippet
            if end < len(content):
                snippet = snippet + "..."

            snippets[conversation_id] = snippet
    else:
        # Preview mode - get last user message for each conversation
        query = (
            select(Message.conversation_id, Message.content)
            .where(Message.conversation_id.in_(conversation_ids))
            .where(Message.role == "user")
            .order_by(Message.conversation_id, Message.created_at.desc())
        )
        result = await db.execute(query)
        rows = result.all()

        for conversation_id, content in rows:
            if conversation_id in snippets:
                continue

            # Truncate to preview length
            snippet = content[:preview_length] + "..." if len(content) > preview_length else content
            snippets[conversation_id] = snippet

    return snippets


async def create_conversation(
    db: AsyncSession,
    *,
    user_id: UUID | None = None,
    project_id: UUID | None = None,
    title: str | None = None,
) -> Conversation:
    """Create a new conversation."""
    conversation = Conversation(
        user_id=user_id,
        project_id=project_id,
        title=title,
    )
    db.add(conversation)
    await db.flush()
    await db.refresh(conversation)
    # Load project relationship if present
    if project_id:
        query = (
            select(Conversation)
            .options(selectinload(Conversation.project))
            .where(Conversation.id == conversation.id)
        )
        result = await db.execute(query)
        return result.scalar_one()
    return conversation


async def update_conversation(
    db: AsyncSession,
    *,
    db_conversation: Conversation,
    update_data: dict,
) -> Conversation:
    """Update a conversation."""
    for field, value in update_data.items():
        setattr(db_conversation, field, value)

    db.add(db_conversation)
    await db.flush()
    await db.refresh(db_conversation)
    return db_conversation


async def archive_conversation(
    db: AsyncSession,
    conversation_id: UUID,
) -> Conversation | None:
    """Archive a conversation."""
    conversation = await get_conversation_by_id(db, conversation_id)
    if conversation:
        conversation.is_archived = True
        db.add(conversation)
        await db.flush()
        await db.refresh(conversation)
    return conversation


async def delete_conversation(db: AsyncSession, conversation_id: UUID) -> bool:
    """Delete a conversation and all related messages/tool_calls (cascades)."""
    conversation = await get_conversation_by_id(db, conversation_id)
    if conversation:
        await db.delete(conversation)
        await db.flush()
        return True
    return False


async def get_message_by_id(db: AsyncSession, message_id: UUID) -> Message | None:
    """Get message by ID."""
    return await db.get(Message, message_id)


async def get_messages_by_conversation(
    db: AsyncSession,
    conversation_id: UUID,
    *,
    skip: int = 0,
    limit: int = 100,
    include_tool_calls: bool = False,
) -> list[Message]:
    """Get messages for a conversation with pagination."""
    query = select(Message).where(Message.conversation_id == conversation_id)
    if include_tool_calls:
        query = query.options(selectinload(Message.tool_calls))
    query = query.order_by(Message.created_at.asc()).offset(skip).limit(limit)
    result = await db.execute(query)
    return list(result.scalars().all())


async def count_messages(db: AsyncSession, conversation_id: UUID) -> int:
    """Count messages in a conversation."""
    query = select(func.count(Message.id)).where(Message.conversation_id == conversation_id)
    result = await db.execute(query)
    return result.scalar() or 0


async def create_message(
    db: AsyncSession,
    *,
    conversation_id: UUID,
    role: str,
    content: str,
    model_name: str | None = None,
    tokens_used: int | None = None,
) -> Message:
    """Create a new message."""
    message = Message(
        conversation_id=conversation_id,
        role=role,
        content=content,
        model_name=model_name,
        tokens_used=tokens_used,
    )
    db.add(message)
    await db.flush()
    await db.refresh(message)

    # Update conversation's updated_at timestamp
    await db.execute(
        sql_update(Conversation)
        .where(Conversation.id == conversation_id)
        .values(updated_at=message.created_at)
    )

    return message


async def delete_message(db: AsyncSession, message_id: UUID) -> bool:
    """Delete a message."""
    message = await get_message_by_id(db, message_id)
    if message:
        await db.delete(message)
        await db.flush()
        return True
    return False


async def get_tool_call_by_id(db: AsyncSession, tool_call_id: UUID) -> ToolCall | None:
    """Get tool call by ID."""
    return await db.get(ToolCall, tool_call_id)


async def get_tool_calls_by_message(
    db: AsyncSession,
    message_id: UUID,
) -> list[ToolCall]:
    """Get tool calls for a message."""
    query = (
        select(ToolCall)
        .where(ToolCall.message_id == message_id)
        .order_by(ToolCall.started_at.asc())
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_tool_call(
    db: AsyncSession,
    *,
    message_id: UUID,
    tool_call_id: str,
    tool_name: str,
    args: dict,
    started_at: datetime,
) -> ToolCall:
    """Create a new tool call record."""
    tool_call = ToolCall(
        message_id=message_id,
        tool_call_id=tool_call_id,
        tool_name=tool_name,
        args=args,
        started_at=started_at,
        status="running",
    )
    db.add(tool_call)
    await db.flush()
    await db.refresh(tool_call)
    return tool_call


async def complete_tool_call(
    db: AsyncSession,
    *,
    db_tool_call: ToolCall,
    result: str,
    completed_at: datetime,
    success: bool = True,
) -> ToolCall:
    """Mark a tool call as completed."""
    db_tool_call.result = result
    db_tool_call.completed_at = completed_at
    db_tool_call.status = "completed" if success else "failed"

    # Calculate duration
    if db_tool_call.started_at:
        delta = completed_at - db_tool_call.started_at
        db_tool_call.duration_ms = int(delta.total_seconds() * 1000)

    db.add(db_tool_call)
    await db.flush()
    await db.refresh(db_tool_call)
    return db_tool_call


async def create_message_segment(
    db: AsyncSession,
    *,
    message_id: UUID,
    sequence: int,
    segment_type: str,
    content: str | None = None,
    tool_call_id: UUID | None = None,
) -> MessageSegment:
    """Create a new message segment.

    Args:
        message_id: The message this segment belongs to
        sequence: Order within the message (0, 1, 2, ...)
        segment_type: 'text' or 'tool_call'
        content: Text content (for text segments)
        tool_call_id: Reference to tool call (for tool_call segments)
    """
    segment = MessageSegment(
        message_id=message_id,
        sequence=sequence,
        segment_type=segment_type,
        content=content,
        tool_call_id=tool_call_id,
    )
    db.add(segment)
    await db.flush()
    await db.refresh(segment)
    return segment


async def create_message_segments_bulk(
    db: AsyncSession,
    message_id: UUID,
    segments: list[dict],
) -> list[MessageSegment]:
    """Create multiple message segments at once.

    Args:
        message_id: The message these segments belong to
        segments: List of dicts with keys: segment_type, content (optional), tool_call_id (optional)
    """
    created_segments = []
    for idx, seg_data in enumerate(segments):
        segment = MessageSegment(
            message_id=message_id,
            sequence=idx,
            segment_type=seg_data["segment_type"],
            content=seg_data.get("content"),
            tool_call_id=seg_data.get("tool_call_id"),
        )
        db.add(segment)
        created_segments.append(segment)

    await db.flush()
    for seg in created_segments:
        await db.refresh(seg)
    return created_segments
