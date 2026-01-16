from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.chart_artifact import ChartArtifact


async def get_chart_by_id(db: AsyncSession, chart_id: UUID) -> ChartArtifact | None:
    """Get chart artifact by ID."""
    return await db.get(ChartArtifact, chart_id)


async def get_charts_by_tool_call(
    db: AsyncSession,
    tool_call_id: UUID,
) -> list[ChartArtifact]:
    """Get all chart artifacts for a specific tool call."""
    query = (
        select(ChartArtifact)
        .where(ChartArtifact.tool_call_id == tool_call_id)
        .order_by(ChartArtifact.created_at.asc())
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_charts_by_conversation(
    db: AsyncSession,
    conversation_id: UUID,
    *,
    skip: int = 0,
    limit: int = 50,
) -> list[ChartArtifact]:
    """Get all chart artifacts for a conversation with pagination."""
    query = (
        select(ChartArtifact)
        .where(ChartArtifact.conversation_id == conversation_id)
        .order_by(ChartArtifact.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_charts_by_user(
    db: AsyncSession,
    user_id: UUID,
    *,
    skip: int = 0,
    limit: int = 50,
) -> list[ChartArtifact]:
    """Get all chart artifacts for a user with pagination."""
    query = (
        select(ChartArtifact)
        .where(ChartArtifact.user_id == user_id)
        .order_by(ChartArtifact.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def create_chart(
    db: AsyncSession,
    *,
    tool_call_id: UUID | None,
    user_id: UUID,
    conversation_id: UUID,
    file_path: str,
    file_name: str,
    chart_type: str,
    title: str,
    description: str | None = None,
    width: int = 800,
    height: int = 600,
    file_size_bytes: int | None = None,
    chart_metadata: dict | None = None,
) -> ChartArtifact:
    """Create a new chart artifact record."""
    chart = ChartArtifact(
        tool_call_id=tool_call_id,
        user_id=user_id,
        conversation_id=conversation_id,
        file_path=file_path,
        file_name=file_name,
        chart_type=chart_type,
        title=title,
        description=description,
        width=width,
        height=height,
        file_size_bytes=file_size_bytes,
        chart_metadata=chart_metadata or {},
    )
    db.add(chart)
    await db.flush()
    await db.refresh(chart)
    return chart


async def delete_chart(db: AsyncSession, chart_id: UUID) -> bool:
    """Delete a chart artifact record.

    Returns:
        True if chart was deleted, False if not found.
    """
    chart = await get_chart_by_id(db, chart_id)
    if chart:
        await db.delete(chart)
        await db.flush()
        return True
    return False
