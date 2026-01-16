from uuid import UUID

from fastapi import APIRouter, Query, status

from app.api.deps import CurrentUser, ProjectSvc
from app.db.models.project import ProjectEnvironment, UserProject
from app.schemas.project import (
    ProjectEnvironmentRead,
    SetDefaultEnvironmentsRequest,
    UserProjectCreate,
    UserProjectList,
    UserProjectRead,
    UserProjectUpdate,
)

router = APIRouter()


def _project_to_read(project: UserProject) -> UserProjectRead:
    """Convert project model to read schema."""
    return UserProjectRead(
        id=project.id,
        user_id=project.user_id,
        name=project.name,
        logfire_organization=project.logfire_organization,
        logfire_data_region=project.logfire_data_region,
        is_default=project.is_default,
        token_preview=f"...{project.logfire_read_token[-4:]}"
        if project.logfire_read_token
        else None,
        environments=[
            ProjectEnvironmentRead(
                id=env.id,
                project_id=env.project_id,
                environment_name=env.environment_name,
                is_default=env.is_default,
                last_seen_at=env.last_seen_at,
            )
            for env in (project.environments or [])
        ],
        created_at=project.created_at,
        updated_at=project.updated_at,
    )


def _env_to_read(env: ProjectEnvironment) -> ProjectEnvironmentRead:
    """Convert environment model to read schema."""
    return ProjectEnvironmentRead(
        id=env.id,
        project_id=env.project_id,
        environment_name=env.environment_name,
        is_default=env.is_default,
        last_seen_at=env.last_seen_at,
    )


@router.get("", response_model=UserProjectList)
async def list_projects(
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """List user's projects."""
    items, total = await project_service.list_projects(current_user.id)
    return UserProjectList(
        items=[_project_to_read(p) for p in items],
        total=total,
    )


@router.post("", response_model=UserProjectRead, status_code=status.HTTP_201_CREATED)
async def create_project(
    data: UserProjectCreate,
    project_service: ProjectSvc,
    current_user: CurrentUser,
    sync_environments: bool = Query(
        True,
        description="Automatically sync environments from Logfire after creation",
    ),
):
    """Create a new project.

    By default, environments are automatically synced from Logfire after
    project creation. Set sync_environments=false to skip this step.
    """
    if sync_environments:
        project, environments = await project_service.create_project_with_sync(
            current_user.id, data
        )
        # Attach environments to project for _project_to_read
        project.environments = environments
    else:
        project = await project_service.create_project(current_user.id, data)
        project.environments = []

    return _project_to_read(project)


@router.get("/{project_id}", response_model=UserProjectRead)
async def get_project(
    project_id: UUID,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Get a project by ID."""
    project = await project_service.get_project(
        project_id, user_id=current_user.id, include_environments=True
    )
    return _project_to_read(project)


@router.patch("/{project_id}", response_model=UserProjectRead)
async def update_project(
    project_id: UUID,
    data: UserProjectUpdate,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Update a project."""
    project = await project_service.update_project(project_id, current_user.id, data)
    return _project_to_read(project)


@router.delete("/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_project(
    project_id: UUID,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Delete a project."""
    await project_service.delete_project(project_id, current_user.id)


@router.post(
    "/{project_id}/sync",
    response_model=list[ProjectEnvironmentRead],
)
async def sync_environments(
    project_id: UUID,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Sync environments from Logfire for a project.

    Queries Logfire API for available deployment environments
    and stores them in the database.
    """
    environments = await project_service.sync_environments(
        project_id, current_user.id, force_refresh=True
    )
    return [_env_to_read(env) for env in environments]


@router.get(
    "/{project_id}/environments",
    response_model=list[ProjectEnvironmentRead],
)
async def get_environments(
    project_id: UUID,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Get environments for a project."""
    environments = await project_service.get_environments(project_id, current_user.id)
    return [_env_to_read(env) for env in environments]


@router.patch(
    "/{project_id}/environments",
    response_model=list[ProjectEnvironmentRead],
)
async def update_default_environments(
    project_id: UUID,
    data: SetDefaultEnvironmentsRequest,
    project_service: ProjectSvc,
    current_user: CurrentUser,
):
    """Update which environments are marked as default."""
    environments = await project_service.update_default_environments(
        project_id, current_user.id, data.environment_names
    )
    return [_env_to_read(env) for env in environments]
