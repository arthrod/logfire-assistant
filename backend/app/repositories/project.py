from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy import update as sql_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.db.models.project import ProjectEnvironment, UserProject


async def get_by_id(
    db: AsyncSession,
    project_id: UUID,
    *,
    include_environments: bool = False,
) -> UserProject | None:
    """Get project by ID."""
    query = select(UserProject).where(UserProject.id == project_id)
    if include_environments:
        query = query.options(selectinload(UserProject.environments))
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_by_user(
    db: AsyncSession,
    user_id: UUID,
    *,
    include_environments: bool = False,
) -> list[UserProject]:
    """Get all projects for a user."""
    query = (
        select(UserProject)
        .where(UserProject.user_id == user_id)
        .order_by(UserProject.created_at.desc())
    )
    if include_environments:
        query = query.options(selectinload(UserProject.environments))
    result = await db.execute(query)
    return list(result.scalars().all())


async def get_default(
    db: AsyncSession,
    user_id: UUID,
) -> UserProject | None:
    """Get user's default project."""
    query = (
        select(UserProject)
        .where(UserProject.user_id == user_id, UserProject.is_default == True)  # noqa: E712
        .options(selectinload(UserProject.environments))
    )
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def get_by_name(
    db: AsyncSession,
    user_id: UUID,
    name: str,
) -> UserProject | None:
    """Get project by name for a user."""
    query = select(UserProject).where(
        UserProject.user_id == user_id,
        UserProject.name == name,
    )
    result = await db.execute(query)
    return result.scalar_one_or_none()


async def create(
    db: AsyncSession,
    *,
    user_id: UUID,
    name: str,
    logfire_read_token: str,
    logfire_data_region: str = "us",
    logfire_organization: str | None = None,
    is_default: bool = False,
) -> UserProject:
    """Create a new project."""
    if is_default:
        await unset_default(db, user_id)

    project = UserProject(
        user_id=user_id,
        name=name,
        logfire_organization=logfire_organization,
        logfire_read_token=logfire_read_token,
        logfire_data_region=logfire_data_region,
        is_default=is_default,
    )
    db.add(project)
    await db.flush()
    await db.refresh(project)
    return project


async def update(
    db: AsyncSession,
    *,
    db_project: UserProject,
    update_data: dict,
) -> UserProject:
    """Update a project."""
    if update_data.get("is_default"):
        await unset_default(db, db_project.user_id)

    for field, value in update_data.items():
        setattr(db_project, field, value)

    db.add(db_project)
    await db.flush()

    # Reload with environments to avoid lazy loading issues
    query = (
        select(UserProject)
        .options(selectinload(UserProject.environments))
        .where(UserProject.id == db_project.id)
    )
    result = await db.execute(query)
    return result.scalar_one()


async def delete(db: AsyncSession, project_id: UUID) -> bool:
    """Delete a project."""
    project = await get_by_id(db, project_id)
    if project:
        await db.delete(project)
        await db.flush()
        return True
    return False


async def unset_default(db: AsyncSession, user_id: UUID) -> None:
    """Unset is_default for all user's projects."""
    await db.execute(
        sql_update(UserProject).where(UserProject.user_id == user_id).values(is_default=False)
    )


async def count(db: AsyncSession, user_id: UUID) -> int:
    """Count user's projects."""
    query = select(func.count(UserProject.id)).where(UserProject.user_id == user_id)
    result = await db.execute(query)
    return result.scalar() or 0


async def get_environments(
    db: AsyncSession,
    project_id: UUID,
) -> list[ProjectEnvironment]:
    """Get all environments for a project."""
    query = (
        select(ProjectEnvironment)
        .where(ProjectEnvironment.project_id == project_id)
        .order_by(ProjectEnvironment.environment_name)
    )
    result = await db.execute(query)
    return list(result.scalars().all())


async def sync_environments(
    db: AsyncSession,
    project_id: UUID,
    environment_names: list[str],
) -> list[ProjectEnvironment]:
    """Sync discovered environments for a project.

    Replaces all environments with the new list:
    - Deletes environments not in the new list
    - Updates last_seen_at for existing environments
    - Creates new environments
    """
    query = select(ProjectEnvironment).where(ProjectEnvironment.project_id == project_id)
    result = await db.execute(query)
    existing = {env.environment_name: env for env in result.scalars().all()}

    now = datetime.now(UTC)
    synced = []
    new_env_names = set(environment_names)

    # Delete environments that are no longer found
    for env_name, env in existing.items():
        if env_name not in new_env_names:
            await db.delete(env)

    # Update existing or create new environments
    for env_name in environment_names:
        if env_name in existing:
            existing[env_name].last_seen_at = now
            synced.append(existing[env_name])
        else:
            env = ProjectEnvironment(
                project_id=project_id,
                environment_name=env_name,
                is_default=False,
                last_seen_at=now,
            )
            db.add(env)
            synced.append(env)

    await db.flush()
    # Return sorted by name for consistent ordering
    return sorted(synced, key=lambda e: e.environment_name)


async def update_default_environments(
    db: AsyncSession,
    project_id: UUID,
    default_env_names: list[str],
) -> list[ProjectEnvironment]:
    """Update which environments are default."""
    query = (
        select(ProjectEnvironment)
        .where(ProjectEnvironment.project_id == project_id)
        .order_by(ProjectEnvironment.environment_name)
    )
    result = await db.execute(query)

    updated = []
    for env in result.scalars().all():
        env.is_default = env.environment_name in default_env_names
        updated.append(env)

    await db.flush()
    return updated
