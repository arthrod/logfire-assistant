from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.db.models.conversation import Conversation


class UserProject(Base, TimestampMixin):
    """User's Logfire project configuration.

    Each user can have multiple projects, each with its own read token.
    """

    __tablename__ = "user_projects"
    __table_args__ = (UniqueConstraint("user_id", "name", name="uq_user_project_name"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False)  # Project name from Logfire API
    logfire_organization: Mapped[str | None] = mapped_column(
        String(255), nullable=True
    )  # Org name from Logfire API
    logfire_read_token: Mapped[str] = mapped_column(String(500), nullable=False)
    logfire_data_region: Mapped[str] = mapped_column(String(10), nullable=False, default="us")
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    # Relationships
    environments: Mapped[list[ProjectEnvironment]] = relationship(
        "ProjectEnvironment",
        back_populates="project",
        cascade="all, delete-orphan",
        order_by="ProjectEnvironment.environment_name",
    )
    conversations: Mapped[list[Conversation]] = relationship(
        "Conversation",
        back_populates="project",
    )

    def __repr__(self) -> str:
        return f"<UserProject(id={self.id}, name={self.name})>"


class ProjectEnvironment(Base):
    """Cached environment for a project.

    Stores discovered environments and user's default selection.
    """

    __tablename__ = "project_environments"
    __table_args__ = (
        UniqueConstraint("project_id", "environment_name", name="uq_project_env_name"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    project_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("user_projects.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    environment_name: Mapped[str] = mapped_column(String(255), nullable=False)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=datetime.utcnow
    )

    # Relationships
    project: Mapped[UserProject] = relationship("UserProject", back_populates="environments")

    def __repr__(self) -> str:
        return f"<ProjectEnvironment(project_id={self.project_id}, name={self.environment_name})>"
