from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AuthorizationError, NotFoundError
from app.db.models.custom_prompt import CustomPrompt
from app.repositories import custom_prompt as prompt_repo
from app.schemas.custom_prompt import CustomPromptCreate, CustomPromptUpdate


class PromptService:
    """Service for custom prompt operations."""

    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_prompts_config(
        self,
        user_id: UUID,
    ) -> tuple[list[CustomPrompt], list[str]]:
        """Get full prompts configuration for a user.

        Returns:
            Tuple of (custom_prompts, disabled_builtin_ids).
        """
        custom_prompts = await prompt_repo.get_by_user(self.db, user_id)
        disabled_ids = await prompt_repo.get_disabled_builtin_ids(self.db, user_id)
        return custom_prompts, disabled_ids

    async def list_custom_prompts(self, user_id: UUID) -> list[CustomPrompt]:
        """List user's custom prompts."""
        return await prompt_repo.get_by_user(self.db, user_id)

    async def get_custom_prompt(self, prompt_id: UUID, user_id: UUID) -> CustomPrompt:
        """Get a custom prompt by ID with ownership check.

        Raises:
            NotFoundError: If prompt does not exist.
            AuthorizationError: If user doesn't own the prompt.
        """
        prompt = await prompt_repo.get_by_id(self.db, prompt_id)
        if not prompt:
            raise NotFoundError(message=f"CustomPrompt {prompt_id} not found")
        if prompt.user_id != user_id:
            raise AuthorizationError(message="Not authorized to access this prompt")
        return prompt

    async def create_custom_prompt(
        self,
        user_id: UUID,
        data: CustomPromptCreate,
    ) -> CustomPrompt:
        """Create a new custom prompt."""
        return await prompt_repo.create(
            self.db,
            user_id=user_id,
            name=data.name,
            prompt=data.prompt,
        )

    async def update_custom_prompt(
        self,
        prompt_id: UUID,
        user_id: UUID,
        data: CustomPromptUpdate,
    ) -> CustomPrompt:
        """Update a custom prompt.

        Raises:
            NotFoundError: If prompt does not exist.
            AuthorizationError: If user doesn't own the prompt.
        """
        prompt = await self.get_custom_prompt(prompt_id, user_id)
        update_data = data.model_dump(exclude_unset=True)
        return await prompt_repo.update(self.db, db_prompt=prompt, update_data=update_data)

    async def delete_custom_prompt(self, prompt_id: UUID, user_id: UUID) -> None:
        """Delete a custom prompt.

        Raises:
            NotFoundError: If prompt does not exist.
            AuthorizationError: If user doesn't own the prompt.
        """
        await self.get_custom_prompt(prompt_id, user_id)
        await prompt_repo.delete_prompt(self.db, prompt_id)

    async def toggle_builtin_prompt(
        self,
        user_id: UUID,
        builtin_prompt_id: str,
        is_enabled: bool,
    ) -> None:
        """Toggle a builtin prompt enabled/disabled."""
        await prompt_repo.toggle_builtin(
            self.db,
            user_id=user_id,
            builtin_prompt_id=builtin_prompt_id,
            is_enabled=is_enabled,
        )
