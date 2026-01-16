from uuid import UUID

from fastapi import APIRouter, status

from app.api.deps import CurrentUser, PromptSvc
from app.schemas.custom_prompt import (
    CustomPromptCreate,
    CustomPromptList,
    CustomPromptRead,
    CustomPromptUpdate,
    PromptsConfigRead,
    ToggleBuiltinPromptRequest,
)

router = APIRouter()


@router.get("", response_model=PromptsConfigRead)
async def get_prompts_config(
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Get full prompts configuration (custom prompts + disabled builtin IDs)."""
    custom_prompts, disabled_ids = await prompt_service.get_prompts_config(current_user.id)

    return PromptsConfigRead(
        custom_prompts=[CustomPromptRead.model_validate(p) for p in custom_prompts],
        disabled_builtin_ids=disabled_ids,
    )


@router.get("/custom", response_model=CustomPromptList)
async def list_custom_prompts(
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """List user's custom prompts."""
    prompts = await prompt_service.list_custom_prompts(current_user.id)
    return CustomPromptList(
        items=[CustomPromptRead.model_validate(p) for p in prompts],
        total=len(prompts),
    )


@router.post("/custom", response_model=CustomPromptRead, status_code=status.HTTP_201_CREATED)
async def create_custom_prompt(
    data: CustomPromptCreate,
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Create a new custom prompt."""
    prompt = await prompt_service.create_custom_prompt(current_user.id, data)
    return CustomPromptRead.model_validate(prompt)


@router.get("/custom/{prompt_id}", response_model=CustomPromptRead)
async def get_custom_prompt(
    prompt_id: UUID,
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Get a custom prompt by ID."""
    prompt = await prompt_service.get_custom_prompt(prompt_id, current_user.id)
    return CustomPromptRead.model_validate(prompt)


@router.patch("/custom/{prompt_id}", response_model=CustomPromptRead)
async def update_custom_prompt(
    prompt_id: UUID,
    data: CustomPromptUpdate,
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Update a custom prompt."""
    prompt = await prompt_service.update_custom_prompt(prompt_id, current_user.id, data)
    return CustomPromptRead.model_validate(prompt)


@router.delete("/custom/{prompt_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_custom_prompt(
    prompt_id: UUID,
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Delete a custom prompt."""
    await prompt_service.delete_custom_prompt(prompt_id, current_user.id)


@router.post("/builtin/toggle", status_code=status.HTTP_204_NO_CONTENT)
async def toggle_builtin_prompt(
    data: ToggleBuiltinPromptRequest,
    prompt_service: PromptSvc,
    current_user: CurrentUser,
):
    """Toggle a builtin prompt enabled/disabled."""
    await prompt_service.toggle_builtin_prompt(
        current_user.id,
        data.builtin_prompt_id,
        data.is_enabled,
    )
