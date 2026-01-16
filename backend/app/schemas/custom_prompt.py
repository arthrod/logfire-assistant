from uuid import UUID

from pydantic import Field

from app.schemas.base import BaseSchema, TimestampSchema


class CustomPromptBase(BaseSchema):
    """Base custom prompt schema."""

    name: str = Field(..., min_length=1, max_length=100)
    prompt: str = Field(..., min_length=1, max_length=2000)
    is_enabled: bool = True


class CustomPromptCreate(BaseSchema):
    """Create custom prompt."""

    name: str = Field(..., min_length=1, max_length=100)
    prompt: str = Field(..., min_length=1, max_length=2000)


class CustomPromptUpdate(BaseSchema):
    """Update custom prompt."""

    name: str | None = Field(None, min_length=1, max_length=100)
    prompt: str | None = Field(None, min_length=1, max_length=2000)
    is_enabled: bool | None = None


class CustomPromptRead(CustomPromptBase, TimestampSchema):
    """Read custom prompt."""

    id: UUID
    user_id: UUID


class CustomPromptList(BaseSchema):
    """List of custom prompts."""

    items: list[CustomPromptRead]
    total: int


class DisabledBuiltinPromptRead(BaseSchema):
    """Read disabled builtin prompt."""

    id: UUID
    user_id: UUID
    builtin_prompt_id: str


class ToggleBuiltinPromptRequest(BaseSchema):
    """Request to toggle a builtin prompt."""

    builtin_prompt_id: str = Field(..., min_length=1, max_length=50)
    is_enabled: bool


class PromptsConfigRead(BaseSchema):
    """Full prompts configuration for a user."""

    custom_prompts: list[CustomPromptRead]
    disabled_builtin_ids: list[str]
