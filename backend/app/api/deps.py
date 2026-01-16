from typing import Annotated
from uuid import UUID

from fastapi import Cookie, Depends, Query, Request, WebSocket
from fastapi.security import OAuth2PasswordBearer
from fastapi.security.utils import get_authorization_scheme_param
from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.redis import RedisClient
from app.core.config import settings
from app.core.exceptions import AuthenticationError, AuthorizationError
from app.core.security import verify_token
from app.db.models.user import User, UserRole
from app.db.session import get_db_context, get_db_session
from app.services.conversation import ConversationService
from app.services.project import ProjectService
from app.services.prompt import PromptService
from app.services.user import UserService

WS_CLOSE_AUTH_ERROR = 4001

DBSession = Annotated[AsyncSession, Depends(get_db_session)]


async def get_redis(request: Request) -> RedisClient:
    """Get Redis client from lifespan state."""
    return request.state.redis


Redis = Annotated[RedisClient, Depends(get_redis)]


def get_user_service(db: DBSession) -> UserService:
    return UserService(db)


def get_conversation_service(db: DBSession) -> ConversationService:
    """Create ConversationService instance with database session."""
    return ConversationService(db)


def get_prompt_service(db: DBSession) -> PromptService:
    """Create PromptService instance with database session."""
    return PromptService(db)


UserSvc = Annotated[UserService, Depends(get_user_service)]
ConversationSvc = Annotated[ConversationService, Depends(get_conversation_service)]
PromptSvc = Annotated[PromptService, Depends(get_prompt_service)]


async def get_project_service(db: DBSession, redis: Redis) -> ProjectService:
    """Create ProjectService instance with database session and Redis."""
    return ProjectService(db, redis_client=redis)


ProjectSvc = Annotated[ProjectService, Depends(get_project_service)]

oauth2_scheme = OAuth2PasswordBearer(tokenUrl=f"{settings.API_V1_STR}/auth/login")


def _validate_token_payload(token: str) -> UUID:
    """Validate JWT token and extract user ID.

    Args:
        token: JWT token string.

    Returns:
        User ID from token payload.

    Raises:
        AuthenticationError: If token is invalid, expired, or has wrong type.
    """
    payload = verify_token(token)
    if payload is None:
        raise AuthenticationError(message="Invalid or expired token")

    if payload.get("type") != "access":
        raise AuthenticationError(message="Invalid token type")

    user_id = payload.get("sub")
    if user_id is None:
        raise AuthenticationError(message="Invalid token payload")

    return UUID(user_id)


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    user_service: UserSvc,
) -> User:
    """Get current authenticated user from JWT token.

    Returns the full User object including role information.

    Raises:
        AuthenticationError: If token is invalid or user not found.
    """
    user_id = _validate_token_payload(token)
    user = await user_service.get_by_id(user_id)

    if not user.is_active:
        raise AuthenticationError(message="User account is disabled")

    return user


class RoleChecker:
    """Dependency class for role-based access control.

    Usage:
        # Require admin role
        @router.get("/admin-only")
        async def admin_endpoint(
            user: Annotated[User, Depends(RoleChecker(UserRole.ADMIN))]
        ):
            ...

        # Require any authenticated user
        @router.get("/users")
        async def users_endpoint(
            user: Annotated[User, Depends(get_current_user)]
        ):
            ...
    """

    def __init__(self, required_role: UserRole) -> None:
        self.required_role = required_role

    async def __call__(
        self,
        user: Annotated[User, Depends(get_current_user)],
    ) -> User:
        """Check if user has the required role.

        Raises:
            AuthorizationError: If user doesn't have the required role.
        """
        if not user.has_role(self.required_role):
            raise AuthorizationError(
                message=f"Role '{self.required_role.value}' required for this action"
            )
        return user


async def get_current_active_superuser(
    current_user: Annotated[User, Depends(get_current_user)],
) -> User:
    """Get current user and verify they are a superuser.

    Raises:
        AuthorizationError: If user is not a superuser.
    """
    if not current_user.is_superuser:
        raise AuthorizationError(message="Superuser privileges required")
    return current_user


# Type aliases for dependency injection
CurrentUser = Annotated[User, Depends(get_current_user)]
CurrentSuperuser = Annotated[User, Depends(get_current_active_superuser)]
CurrentAdmin = Annotated[User, Depends(RoleChecker(UserRole.ADMIN))]


def _extract_token_from_request(
    request: Request,
    query_token: str | None,
    cookie_token: str | None,
) -> str:
    """Extract JWT token from request (header, query param, or cookie).

    Args:
        request: FastAPI request object.
        query_token: Token from query parameter.
        cookie_token: Token from cookie.

    Returns:
        Extracted token string.

    Raises:
        AuthenticationError: If no token found.
    """
    # Try Authorization header first
    authorization = request.headers.get("Authorization")
    if authorization:
        scheme, credentials = get_authorization_scheme_param(authorization)
        if scheme.lower() == "bearer" and credentials:
            return credentials

    # Fall back to query parameter, then cookie
    if query_token:
        return query_token
    if cookie_token:
        return cookie_token

    raise AuthenticationError(message="Missing authentication token")


async def get_current_user_flexible(
    request: Request,
    user_service: UserSvc,
    token: str | None = Query(None, alias="token"),
    access_token: str | None = Cookie(None),
) -> User:
    """Get current authenticated user from JWT token.

    Token can be passed as:
    - Authorization header: Bearer <jwt>
    - Query parameter: ?token=<jwt>
    - Cookie: access_token

    This is useful for endpoints that need to be accessed from <img> tags
    where you can't set Authorization headers.

    Raises:
        AuthenticationError: If token is invalid or user not found.
    """
    auth_token = _extract_token_from_request(request, token, access_token)
    user_id = _validate_token_payload(auth_token)
    user = await user_service.get_by_id(user_id)

    if not user.is_active:
        raise AuthenticationError(message="User account is disabled")

    return user


CurrentUserFlexible = Annotated[User, Depends(get_current_user_flexible)]


async def get_current_user_ws(
    websocket: WebSocket,
    token: str | None = Query(None, alias="token"),
    access_token: str | None = Cookie(None),
) -> User:
    """Get current user from WebSocket JWT token.

    Token can be passed either as:
    - Query parameter: ws://...?token=<jwt>
    - Cookie: access_token cookie (set by HTTP login)

    Raises:
        AuthenticationError: If token is invalid or user not found.
    """
    auth_token = token or access_token

    if not auth_token:
        await websocket.close(code=WS_CLOSE_AUTH_ERROR, reason="Missing authentication token")
        raise AuthenticationError(message="Missing authentication token")

    try:
        user_id = _validate_token_payload(auth_token)
    except AuthenticationError as e:
        await websocket.close(code=WS_CLOSE_AUTH_ERROR, reason=e.message)
        raise

    async with get_db_context() as db:
        user_service = UserService(db)
        user = await user_service.get_by_id(user_id)

    if not user.is_active:
        await websocket.close(code=WS_CLOSE_AUTH_ERROR, reason="User account is disabled")
        raise AuthenticationError(message="User account is disabled")

    return user
