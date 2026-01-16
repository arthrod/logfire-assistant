from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.base import BaseSchema, TimestampSchema


class ProjectEnvironmentBase(BaseSchema):
    """Base environment schema."""

    environment_name: str = Field(..., max_length=255)
    is_default: bool = False


class ProjectEnvironmentCreate(ProjectEnvironmentBase):
    """Create environment."""

    pass


class ProjectEnvironmentRead(ProjectEnvironmentBase):
    """Read environment."""

    id: UUID
    project_id: UUID
    last_seen_at: datetime


class ProjectEnvironmentUpdate(BaseSchema):
    """Update environment default status."""

    is_default: bool


class UserProjectBase(BaseSchema):
    """Base project schema."""

    name: str = Field(..., max_length=255)
    logfire_organization: str | None = Field(None, max_length=255)
    logfire_data_region: str = Field(default="us", pattern="^(us|eu)$")
    is_default: bool = False


class UserProjectCreate(BaseSchema):
    """Create project.

    Name and organization are fetched automatically from Logfire API.
    """

    logfire_read_token: str = Field(..., min_length=10)
    logfire_data_region: str = Field(default="us", pattern="^(us|eu)$")
    is_default: bool = False


class UserProjectUpdate(BaseSchema):
    """Update project.

    Note: name and organization cannot be changed (read from Logfire API).
    """

    logfire_read_token: str | None = Field(None, min_length=10)
    logfire_data_region: str | None = Field(None, pattern="^(us|eu)$")
    is_default: bool | None = None


class UserProjectRead(UserProjectBase, TimestampSchema):
    """Read project (without token)."""

    id: UUID
    user_id: UUID
    token_preview: str | None = None
    environments: list[ProjectEnvironmentRead] = Field(default_factory=list)


class UserProjectList(BaseSchema):
    """List of projects."""

    items: list[UserProjectRead]
    total: int


class SetDefaultEnvironmentsRequest(BaseSchema):
    """Request to set default environments for a project."""

    environment_names: list[str] = Field(..., min_length=1)
