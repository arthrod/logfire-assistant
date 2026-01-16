from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AlreadyExistsError, AuthenticationError, NotFoundError
from app.core.security import get_password_hash, verify_password
from app.db.models.user import User
from app.repositories import user_repo
from app.schemas.user import UserCreate, UserSettingsRead, UserSettingsUpdate, UserUpdate


def _mask_token(token: str | None) -> str | None:
    """Mask a token for safe display, showing only first and last 4 characters."""
    if not token or len(token) < 12:
        return None
    return f"{token[:4]}...{token[-4:]}"


class UserService:
    """Service for user-related business logic."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_id(self, user_id: UUID) -> User:
        """Get user by ID.

        Raises:
            NotFoundError: If user does not exist.
        """
        user = await user_repo.get_by_id(self.db, user_id)
        if not user:
            raise NotFoundError(
                message="User not found",
                details={"user_id": user_id},
            )
        return user

    async def get_by_email(self, email: str) -> User | None:
        """Get user by email. Returns None if not found."""
        return await user_repo.get_by_email(self.db, email)

    async def get_multi(
        self,
        *,
        skip: int = 0,
        limit: int = 100,
    ) -> list[User]:
        """Get multiple users with pagination."""
        return await user_repo.get_multi(self.db, skip=skip, limit=limit)

    async def register(self, user_in: UserCreate) -> User:
        """Register a new user.

        Raises:
            AlreadyExistsError: If email is already registered.
        """
        existing = await user_repo.get_by_email(self.db, user_in.email)
        if existing:
            raise AlreadyExistsError(
                message="Email already registered",
                details={"email": user_in.email},
            )

        hashed_password = get_password_hash(user_in.password)
        return await user_repo.create(
            self.db,
            email=user_in.email,
            hashed_password=hashed_password,
            full_name=user_in.full_name,
            role=user_in.role.value,
        )

    async def authenticate(self, email: str, password: str) -> User:
        """Authenticate user by email and password.

        Raises:
            AuthenticationError: If credentials are invalid or user is inactive.
        """
        user = await user_repo.get_by_email(self.db, email)
        if (
            not user
            or not user.hashed_password
            or not verify_password(password, user.hashed_password)
        ):
            raise AuthenticationError(message="Invalid email or password")
        if not user.is_active:
            raise AuthenticationError(message="User account is disabled")
        return user

    async def update(self, user_id: UUID, user_in: UserUpdate) -> User:
        """Update user.

        Raises:
            NotFoundError: If user does not exist.
        """
        user = await self.get_by_id(user_id)

        update_data = user_in.model_dump(exclude_unset=True)
        if "password" in update_data:
            update_data["hashed_password"] = get_password_hash(update_data.pop("password"))

        return await user_repo.update(self.db, db_user=user, update_data=update_data)

    async def delete(self, user_id: UUID) -> User:
        """Delete user.

        Raises:
            NotFoundError: If user does not exist.
        """
        user = await user_repo.delete(self.db, user_id)
        if not user:
            raise NotFoundError(
                message="User not found",
                details={"user_id": str(user_id)},
            )
        return user

    @staticmethod
    def get_settings(user: User) -> UserSettingsRead:
        """Get user's API settings with masked token previews."""
        return UserSettingsRead(
            has_logfire_token=bool(user.logfire_read_token),
            has_openai_key=bool(user.openai_api_key),
            has_openrouter_key=bool(user.openrouter_api_key),
            has_pydantic_ai_gateway_key=bool(user.pydantic_ai_gateway_key),
            logfire_token_preview=_mask_token(user.logfire_read_token),
            openai_key_preview=_mask_token(user.openai_api_key),
            openrouter_key_preview=_mask_token(user.openrouter_api_key),
            pydantic_ai_gateway_key_preview=_mask_token(user.pydantic_ai_gateway_key),
            custom_instructions=user.custom_instructions,
        )

    async def update_settings(
        self, user: User, settings_in: UserSettingsUpdate
    ) -> UserSettingsRead:
        """Update user's API settings.

        Only non-null fields will be updated. Empty string clears the field.
        """
        if settings_in.logfire_read_token is not None:
            user.logfire_read_token = settings_in.logfire_read_token or None
        if settings_in.openai_api_key is not None:
            user.openai_api_key = settings_in.openai_api_key or None
        if settings_in.openrouter_api_key is not None:
            user.openrouter_api_key = settings_in.openrouter_api_key or None
        if settings_in.pydantic_ai_gateway_key is not None:
            user.pydantic_ai_gateway_key = settings_in.pydantic_ai_gateway_key or None
        if settings_in.custom_instructions is not None:
            user.custom_instructions = settings_in.custom_instructions or None

        await self.db.flush()
        return self.get_settings(user)
