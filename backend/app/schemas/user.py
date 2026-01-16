from enum import Enum
from uuid import UUID

from pydantic import EmailStr, Field

from app.schemas.base import BaseSchema, TimestampSchema


class UserRole(str, Enum):
    """User role enumeration for API schemas."""

    ADMIN = "admin"
    USER = "user"


class UserBase(BaseSchema):
    """Base user schema."""

    email: EmailStr = Field(max_length=255)
    full_name: str | None = Field(default=None, max_length=255)
    is_active: bool = True


class UserCreate(BaseSchema):
    """Schema for creating a user."""

    email: EmailStr = Field(max_length=255)
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)
    role: UserRole = UserRole.USER


class UserUpdate(BaseSchema):
    """Schema for updating a user."""

    email: EmailStr | None = Field(default=None, max_length=255)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=255)
    is_active: bool | None = None
    role: UserRole | None = None


class UserRead(UserBase, TimestampSchema):
    """Schema for reading a user."""

    id: UUID
    is_superuser: bool = False
    role: UserRole = UserRole.USER


class UserInDB(UserRead):
    """User schema with hashed password (internal use)."""

    hashed_password: str


class UserSettingsUpdate(BaseSchema):
    """Schema for updating user API settings."""

    logfire_read_token: str | None = Field(default=None, max_length=500)
    openai_api_key: str | None = Field(default=None, max_length=500)
    openrouter_api_key: str | None = Field(default=None, max_length=500)
    pydantic_ai_gateway_key: str | None = Field(default=None, max_length=500)
    custom_instructions: str | None = Field(
        default=None,
        max_length=500,
        description="Custom instructions for the AI assistant (max 500 characters)",
    )


class UserSettingsRead(BaseSchema):
    """Schema for reading user API settings (masked for security)."""

    has_logfire_token: bool = Field(description="Whether a Logfire read token is configured")
    has_openai_key: bool = Field(description="Whether an OpenAI API key is configured")
    has_openrouter_key: bool = Field(description="Whether an OpenRouter API key is configured")
    has_pydantic_ai_gateway_key: bool = Field(
        description="Whether a Pydantic AI Gateway API key is configured"
    )
    # Return masked versions for UI confirmation
    logfire_token_preview: str | None = Field(
        default=None, description="First/last chars of token if set"
    )
    openai_key_preview: str | None = Field(
        default=None, description="First/last chars of key if set"
    )
    openrouter_key_preview: str | None = Field(
        default=None, description="First/last chars of key if set"
    )
    pydantic_ai_gateway_key_preview: str | None = Field(
        default=None, description="First/last chars of key if set"
    )
    # Custom instructions (not masked - full text returned)
    custom_instructions: str | None = Field(
        default=None,
        description="Custom instructions for the AI assistant",
    )
