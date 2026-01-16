import logging
from uuid import UUID

from pydantic import BaseModel, Field
from pydantic_ai import RunContext
from sqlalchemy import select

from app.db.models.conversation import Conversation, Message
from app.db.session import get_db_context
from app.repositories import conversation as conv_repo

logger = logging.getLogger(__name__)


class MemorySearchResult(BaseModel):
    """Result from a memory search."""

    conversation_id: str
    conversation_title: str
    message_role: str
    message_snippet: str
    relevance_context: str


class MemorySearchResponse(BaseModel):
    """Response from the memory search tool."""

    success: bool
    results: list[MemorySearchResult]
    query: str
    total_found: int
    message: str | None = None

    def to_json(self) -> str:
        return self.model_dump_json()


def _error_response(query: str, message: str) -> str:
    return MemorySearchResponse(
        success=False,
        results=[],
        query=query,
        total_found=0,
        message=message,
    ).to_json()


def _success_response(query: str, results: list[MemorySearchResult]) -> str:
    return MemorySearchResponse(
        success=True,
        results=results,
        query=query,
        total_found=len(results),
        message=f"Found {len(results)} relevant results from past conversations.",
    ).to_json()


def _create_snippet(content: str, query: str, context_chars: int = 100) -> str:
    """Extract a snippet around the query match."""
    content_lower = content.lower()
    query_lower = query.lower()
    match_pos = content_lower.find(query_lower)

    if match_pos >= 0:
        start = max(0, match_pos - context_chars)
        end = min(len(content), match_pos + len(query) + context_chars)
        snippet = content[start:end]
        if start > 0:
            snippet = "..." + snippet
        if end < len(content):
            snippet = snippet + "..."
        return snippet

    max_length = context_chars * 2
    if len(content) > max_length:
        return content[:max_length] + "..."
    return content


def _parse_uuid(value: str | None, field_name: str) -> UUID | None:
    """Safely parse UUID, returning None if invalid."""
    if not value:
        return None
    try:
        return UUID(value)
    except ValueError:
        logger.warning(f"Invalid UUID for {field_name}: {value}")
        return None


async def search_project_memory(
    ctx: RunContext,
    query: str = Field(..., description="Search query to find in past conversations"),
    max_results: int = Field(default=5, ge=1, le=10, description="Maximum number of results"),
) -> str:
    """Search for relevant information in past conversations from this project.

    Use this tool when you need to:
    - Find what was discussed before about a specific topic
    - Look up previous analysis or findings
    - Reference past conversations the user had
    - Find context from earlier debugging sessions

    Args:
        ctx: Run context with dependencies
        query: The search query to find relevant conversations
        max_results: Maximum number of results to return (1-10)

    Returns:
        JSON string with search results including conversation snippets
    """
    deps = ctx.deps

    if not getattr(deps, "project_memory_enabled", False):
        return _error_response(query, "Project memory is not enabled for this session.")

    user_id = _parse_uuid(getattr(deps, "user_id", None), "user_id")
    conversation_id = _parse_uuid(getattr(deps, "conversation_id", None), "conversation_id")

    if not user_id:
        return _error_response(query, "User context not available.")

    if not conversation_id:
        return _error_response(query, "No active conversation.")

    try:
        async with get_db_context() as db:
            current_conv = await conv_repo.get_conversation_by_id(db, conversation_id)
            if not current_conv or not current_conv.project_id:
                return _error_response(query, "Current conversation has no project.")

            stmt = (
                select(Conversation.id, Conversation.title, Message.role, Message.content)
                .join(Message, Message.conversation_id == Conversation.id)
                .where(
                    Conversation.project_id == current_conv.project_id,
                    Conversation.user_id == user_id,
                    Conversation.id != conversation_id,
                    Conversation.is_archived.is_(False),
                    Message.content.ilike(f"%{query}%"),
                )
                .order_by(Message.created_at.desc())
                .limit(max_results * 2)
            )

            rows = (await db.execute(stmt)).all()

            results: list[MemorySearchResult] = []
            seen_conversations: set[UUID] = set()

            for conv_id, conv_title, msg_role, msg_content in rows:
                if conv_id in seen_conversations:
                    continue
                seen_conversations.add(conv_id)

                results.append(
                    MemorySearchResult(
                        conversation_id=str(conv_id),
                        conversation_title=conv_title or "Untitled conversation",
                        message_role=msg_role,
                        message_snippet=_create_snippet(msg_content, query),
                        relevance_context=f"Found '{query}' in {msg_role} message",
                    )
                )

                if len(results) >= max_results:
                    break

            return _success_response(query, results)

    except Exception as e:
        logger.exception(f"Error searching project memory: {e}")
        return _error_response(query, f"Search failed: {e!s}")
