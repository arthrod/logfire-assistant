from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi_pagination import Page
from fastapi_pagination.ext.sqlalchemy import paginate
from sqlalchemy import select

from app.agents.models import get_available_models
from app.api.deps import (
    DBSession,
    RoleChecker,
    UserSvc,
    get_current_user,
)
from app.db.models.user import User, UserRole
from app.schemas.user import UserRead, UserSettingsRead, UserSettingsUpdate, UserUpdate

router = APIRouter()


@router.get("/me", response_model=UserRead)
async def read_current_user(
    current_user: Annotated[User, Depends(get_current_user)],
):
    """Get current user.

    Returns the authenticated user's profile including their role.
    """
    return current_user


@router.patch("/me", response_model=UserRead)
async def update_current_user(
    user_in: UserUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    user_service: UserSvc,
):
    """Update current user.

    Users can update their own profile (email, full_name).
    Role changes require admin privileges.
    """
    # Prevent non-admin users from changing their own role
    if user_in.role is not None and not current_user.has_role(UserRole.ADMIN):
        user_in.role = None
    return await user_service.update(current_user.id, user_in)


@router.get("", response_model=Page[UserRead])
async def read_users(
    db: DBSession,
    _: Annotated[User, Depends(RoleChecker(UserRole.ADMIN))],
):
    """Get all users (admin only)."""
    return await paginate(db, select(User))


@router.get("/{user_id}", response_model=UserRead)
async def read_user(
    user_id: UUID,
    user_service: UserSvc,
    _: Annotated[User, Depends(RoleChecker(UserRole.ADMIN))],
):
    """Get user by ID (admin only).

    Raises NotFoundError if user does not exist.
    """
    return await user_service.get_by_id(user_id)


@router.patch("/{user_id}", response_model=UserRead)
async def update_user_by_id(
    user_id: UUID,
    user_in: UserUpdate,
    user_service: UserSvc,
    _: Annotated[User, Depends(RoleChecker(UserRole.ADMIN))],
):
    """Update user by ID (admin only).

    Admins can update any user including their role.

    Raises NotFoundError if user does not exist.
    """
    return await user_service.update(user_id, user_in)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user_by_id(
    user_id: UUID,
    user_service: UserSvc,
    _: Annotated[User, Depends(RoleChecker(UserRole.ADMIN))],
):
    """Delete user by ID (admin only).

    Raises NotFoundError if user does not exist.
    """
    await user_service.delete(user_id)


@router.get("/me/settings", response_model=UserSettingsRead)
async def get_user_settings(
    current_user: Annotated[User, Depends(get_current_user)],
    user_service: UserSvc,
):
    """Get current user's API settings.

    Returns masked previews of configured tokens for security.
    """
    return user_service.get_settings(current_user)


@router.patch("/me/settings", response_model=UserSettingsRead)
async def update_user_settings(
    settings_in: UserSettingsUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    user_service: UserSvc,
):
    """Update current user's API settings.

    Only non-null fields will be updated. To clear a field, send an empty string.
    """
    return await user_service.update_settings(current_user, settings_in)


@router.get("/me/available-models")
async def read_available_models(
    current_user: Annotated[User, Depends(get_current_user)],
):
    """Get list of available LLM models based on user's configured API keys.

    Returns models from OpenAI (if openai_api_key is set) and OpenRouter
    (if openrouter_api_key is set).
    """
    return get_available_models(
        has_openai=bool(current_user.openai_api_key),
        has_openrouter=bool(current_user.openrouter_api_key),
    )
