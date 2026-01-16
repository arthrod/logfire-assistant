from __future__ import annotations

import uuid
from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.db.models.conversation import ToolCall


class ChartArtifact(Base, TimestampMixin):
    """Chart artifact model - stores metadata for generated charts.

    Attributes:
        id: Unique chart identifier
        tool_call_id: FK to the tool_call that generated this chart
        user_id: FK to the user who owns this chart (for access control)
        conversation_id: FK to the conversation (for cleanup on delete)
        file_path: Relative path to chart file from static directory
        file_name: Generated filename (UUID-based)
        chart_type: Type of chart (bar, line, pie, etc.)
        title: Chart title
        description: Optional description of what the chart shows
        width: Chart width in pixels
        height: Chart height in pixels
        file_size_bytes: Size of the generated file
        chart_metadata: Additional chart configuration (colors, labels, etc.)
    """

    __tablename__ = "chart_artifacts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    tool_call_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("tool_calls.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    conversation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("conversations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    chart_type: Mapped[str] = mapped_column(String(50), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    width: Mapped[int] = mapped_column(Integer, nullable=False, default=800)
    height: Mapped[int] = mapped_column(Integer, nullable=False, default=600)
    file_size_bytes: Mapped[int | None] = mapped_column(Integer, nullable=True)
    chart_metadata: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)

    # Relationships
    tool_call: Mapped[ToolCall] = relationship("ToolCall", backref="chart_artifacts")

    def __repr__(self) -> str:
        return f"<ChartArtifact(id={self.id}, type={self.chart_type}, title={self.title})>"
