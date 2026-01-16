from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models.custom_prompt import CustomPrompt, DisabledBuiltinPrompt

# Custom Prompts


async def get_by_id(db: AsyncSession, prompt_id: UUID) -> CustomPrompt | None:
    """Get custom prompt by ID."""
    query = select(CustomPrompt).where(CustomPrompt.id == prompt_id)
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_by_user(db: AsyncSession, user_id: UUID) -> list[CustomPrompt]:
    """Get all custom prompts for a user."""
    query = (
        select(CustomPrompt)
        .where(CustomPrompt.user_id == user_id)
        .order_by(CustomPrompt.created_at.desc())
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def create(
    db: AsyncSession,
    *,
    user_id: UUID,
    name: str,
    prompt: str,
) -> CustomPrompt:
    """Create a new custom prompt."""
    custom_prompt = CustomPrompt(
        user_id=user_id,
        name=name,
        prompt=prompt,
        is_enabled=True,
    )
    db.add(custom_prompt)
    await db.flush()
    await db.refresh(custom_prompt)
    return custom_prompt


async def update(
    db: AsyncSession,
    *,
    db_prompt: CustomPrompt,
    update_data: dict,
) -> CustomPrompt:
    """Update a custom prompt."""
    for field, value in update_data.items():
        if value is not None:
            setattr(db_prompt, field, value)

    db.add(db_prompt)
    await db.flush()
    await db.refresh(db_prompt)
    return db_prompt


async def delete_prompt(db: AsyncSession, prompt_id: UUID) -> bool:
    """Delete a custom prompt."""
    prompt = await get_by_id(db, prompt_id)
    if prompt:
        await db.delete(prompt)
        await db.flush()
        return True
    return False


# Disabled Builtin Prompts


async def get_disabled_builtin_ids(db: AsyncSession, user_id: UUID) -> list[str]:
    """Get list of disabled builtin prompt IDs for a user."""
    query = select(DisabledBuiltinPrompt.builtin_prompt_id).where(
        DisabledBuiltinPrompt.user_id == user_id
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def disable_builtin(db: AsyncSession, user_id: UUID, builtin_prompt_id: str) -> None:
    """Disable a builtin prompt for a user."""
    # Check if already disabled
    query = select(DisabledBuiltinPrompt).where(
        DisabledBuiltinPrompt.user_id == user_id,
        DisabledBuiltinPrompt.builtin_prompt_id == builtin_prompt_id,
    )
    result = await db.execute(query)
    if result.scalar_one_or_none():
        return  # Already disabled

    disabled = DisabledBuiltinPrompt(
        user_id=user_id,
        builtin_prompt_id=builtin_prompt_id,
    )
    db.add(disabled)
    await db.flush()


async def enable_builtin(db: AsyncSession, user_id: UUID, builtin_prompt_id: str) -> None:
    """Enable a builtin prompt for a user (remove from disabled list)."""
    await db.execute(
        delete(DisabledBuiltinPrompt).where(
            DisabledBuiltinPrompt.user_id == user_id,
            DisabledBuiltinPrompt.builtin_prompt_id == builtin_prompt_id,
        )
    )
    await db.flush()


async def toggle_builtin(
    db: AsyncSession,
    user_id: UUID,
    builtin_prompt_id: str,
    is_enabled: bool,
) -> None:
    """Toggle a builtin prompt enabled/disabled state."""
    if is_enabled:
        await enable_builtin(db, user_id, builtin_prompt_id)
    else:
        await disable_builtin(db, user_id, builtin_prompt_id)
