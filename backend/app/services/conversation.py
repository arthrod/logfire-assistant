from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.db.models.conversation import Conversation, Message, MessageSegment, ToolCall
from app.repositories import conversation_repo
from app.schemas.conversation import (
    ConversationCreate,
    ConversationUpdate,
    MessageCreate,
    ToolCallComplete,
    ToolCallCreate,
)


class ConversationService:
    """Service for conversation-related business logic."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_conversation(
        self,
        conversation_id: UUID,
        *,
        include_messages: bool = False,
    ) -> Conversation:
        """Get conversation by ID.

        Raises:
            NotFoundError: If conversation does not exist.
        """
        conversation = await conversation_repo.get_conversation_by_id(
            self.db, conversation_id, include_messages=include_messages
        )
        if not conversation:
            raise NotFoundError(
                message="Conversation not found",
                details={"conversation_id": str(conversation_id)},
            )
        return conversation

    async def list_conversations(
        self,
        user_id: UUID | None = None,
        *,
        skip: int = 0,
        limit: int = 50,
        include_archived: bool = False,
        project_id: UUID | None = None,
        search: str | None = None,
    ) -> tuple[list[Conversation], int, dict[UUID, str]]:
        """List conversations with pagination and optional filters.

        Args:
            user_id: Filter by user ID
            skip: Pagination offset
            limit: Pagination limit
            include_archived: Include archived conversations
            project_id: Filter by project ID
            search: Search in conversation title and message content

        Returns:
            Tuple of (conversations, total_count, search_snippets).
            search_snippets is a dict mapping conversation_id to snippet string,
            only populated when search is provided.
        """
        items = await conversation_repo.get_conversations_by_user(
            self.db,
            user_id=user_id,
            skip=skip,
            limit=limit,
            include_archived=include_archived,
            project_id=project_id,
            search=search,
        )
        total = await conversation_repo.count_conversations(
            self.db,
            user_id=user_id,
            include_archived=include_archived,
            project_id=project_id,
            search=search,
        )

        # Get snippets for all conversations (search match or last message preview)
        snippets: dict[UUID, str] = {}
        if items:
            conversation_ids = [conv.id for conv in items]
            snippets = await conversation_repo.get_conversation_snippets(
                self.db, conversation_ids, search
            )

        return items, total, snippets

    async def create_conversation(
        self,
        data: ConversationCreate,
    ) -> Conversation:
        """Create a new conversation."""
        return await conversation_repo.create_conversation(
            self.db,
            user_id=data.user_id,
            project_id=data.project_id,
            title=data.title,
        )

    async def create_conversation_for_project(
        self,
        user_id: UUID,
        project_id: UUID,
        title: str | None = None,
    ) -> Conversation:
        """Create a conversation bound to a project.

        Validates that the project belongs to the user before creating.

        Args:
            user_id: User UUID.
            project_id: Project UUID.
            title: Optional conversation title.

        Returns:
            Created Conversation instance.

        Raises:
            NotFoundError: If project not found or doesn't belong to user.
        """
        from app.services.project import ProjectService

        project_service = ProjectService(self.db)
        await project_service.get_project(project_id, user_id=user_id)

        return await conversation_repo.create_conversation(
            self.db,
            user_id=user_id,
            project_id=project_id,
            title=title,
        )

    async def update_conversation(
        self,
        conversation_id: UUID,
        data: ConversationUpdate,
    ) -> Conversation:
        """Update a conversation.

        Raises:
            NotFoundError: If conversation does not exist.
        """
        conversation = await self.get_conversation(conversation_id)
        update_data = data.model_dump(exclude_unset=True)
        return await conversation_repo.update_conversation(
            self.db, db_conversation=conversation, update_data=update_data
        )

    async def archive_conversation(self, conversation_id: UUID) -> Conversation:
        """Archive a conversation.

        Raises:
            NotFoundError: If conversation does not exist.
        """
        conversation = await conversation_repo.archive_conversation(self.db, conversation_id)
        if not conversation:
            raise NotFoundError(
                message="Conversation not found",
                details={"conversation_id": str(conversation_id)},
            )
        return conversation

    async def delete_conversation(self, conversation_id: UUID) -> bool:
        """Delete a conversation.

        Raises:
            NotFoundError: If conversation does not exist.
        """
        deleted = await conversation_repo.delete_conversation(self.db, conversation_id)
        if not deleted:
            raise NotFoundError(
                message="Conversation not found",
                details={"conversation_id": str(conversation_id)},
            )
        return True

    async def get_message(self, message_id: UUID) -> Message:
        """Get message by ID.

        Raises:
            NotFoundError: If message does not exist.
        """
        message = await conversation_repo.get_message_by_id(self.db, message_id)
        if not message:
            raise NotFoundError(
                message="Message not found",
                details={"message_id": str(message_id)},
            )
        return message

    async def list_messages(
        self,
        conversation_id: UUID,
        *,
        skip: int = 0,
        limit: int = 100,
        include_tool_calls: bool = False,
    ) -> tuple[list[Message], int]:
        """List messages in a conversation.

        Returns:
            Tuple of (messages, total_count).
        """
        # Verify conversation exists
        await self.get_conversation(conversation_id)
        items = await conversation_repo.get_messages_by_conversation(
            self.db,
            conversation_id,
            skip=skip,
            limit=limit,
            include_tool_calls=include_tool_calls,
        )
        total = await conversation_repo.count_messages(self.db, conversation_id)
        return items, total

    async def add_message(
        self,
        conversation_id: UUID,
        data: MessageCreate,
    ) -> Message:
        """Add a message to a conversation.

        Raises:
            NotFoundError: If conversation does not exist.
        """
        # Verify conversation exists
        await self.get_conversation(conversation_id)
        return await conversation_repo.create_message(
            self.db,
            conversation_id=conversation_id,
            role=data.role,
            content=data.content,
            model_name=data.model_name,
            tokens_used=data.tokens_used,
        )

    async def delete_message(self, message_id: UUID) -> bool:
        """Delete a message.

        Raises:
            NotFoundError: If message does not exist.
        """
        deleted = await conversation_repo.delete_message(self.db, message_id)
        if not deleted:
            raise NotFoundError(
                message="Message not found",
                details={"message_id": str(message_id)},
            )
        return True

    async def get_tool_call(self, tool_call_id: UUID) -> ToolCall:
        """Get tool call by ID.

        Raises:
            NotFoundError: If tool call does not exist.
        """
        tool_call = await conversation_repo.get_tool_call_by_id(self.db, tool_call_id)
        if not tool_call:
            raise NotFoundError(
                message="Tool call not found",
                details={"tool_call_id": str(tool_call_id)},
            )
        return tool_call

    async def list_tool_calls(self, message_id: UUID) -> list[ToolCall]:
        """List tool calls for a message."""
        # Verify message exists
        await self.get_message(message_id)
        return await conversation_repo.get_tool_calls_by_message(self.db, message_id)

    async def start_tool_call(
        self,
        message_id: UUID,
        data: ToolCallCreate,
    ) -> ToolCall:
        """Record the start of a tool call.

        Raises:
            NotFoundError: If message does not exist.
        """
        # Verify message exists
        await self.get_message(message_id)
        return await conversation_repo.create_tool_call(
            self.db,
            message_id=message_id,
            tool_call_id=data.tool_call_id,
            tool_name=data.tool_name,
            args=data.args,
            started_at=data.started_at or datetime.now(UTC),
        )

    async def complete_tool_call(
        self,
        tool_call_id: UUID,
        data: ToolCallComplete,
    ) -> ToolCall:
        """Mark a tool call as completed.

        Raises:
            NotFoundError: If tool call does not exist.
        """
        tool_call = await self.get_tool_call(tool_call_id)
        return await conversation_repo.complete_tool_call(
            self.db,
            db_tool_call=tool_call,
            result=data.result,
            completed_at=data.completed_at or datetime.now(UTC),
            success=data.success,
        )

    async def create_message_segments(
        self,
        message_id: UUID,
        segments: list[dict],
    ) -> list[MessageSegment]:
        """Create multiple message segments at once.

        Args:
            message_id: The message these segments belong to.
            segments: List of dicts with keys: segment_type, content (optional), tool_call_id (optional).

        Returns:
            List of created MessageSegment objects.
        """
        return await conversation_repo.create_message_segments_bulk(self.db, message_id, segments)
