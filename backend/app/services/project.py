import logging
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.clients.redis import RedisClient
from app.core.exceptions import AlreadyExistsError, NotFoundError
from app.db.models.project import ProjectEnvironment, UserProject
from app.repositories import project as project_repo
from app.schemas.project import UserProjectCreate, UserProjectUpdate
from app.services.logfire import LogfireService

logger = logging.getLogger(__name__)


class ProjectService:
    """Service for project operations."""

    def __init__(self, db: AsyncSession, redis_client: RedisClient | None = None):
        self.db = db
        self.redis_client = redis_client

    async def get_project(
        self,
        project_id: UUID,
        *,
        user_id: UUID | None = None,
        include_environments: bool = False,
    ) -> UserProject:
        """Get project by ID with optional ownership check.

        Args:
            project_id: Project UUID.
            user_id: If provided, verify project belongs to this user.
            include_environments: If True, load environments relationship.

        Returns:
            UserProject instance.

        Raises:
            NotFoundError: If project not found or doesn't belong to user.
        """
        project = await project_repo.get_by_id(
            self.db, project_id, include_environments=include_environments
        )
        if not project:
            raise NotFoundError(
                message="Project not found",
                details={"project_id": str(project_id)},
            )
        if user_id and project.user_id != user_id:
            raise NotFoundError(
                message="Project not found",
                details={"project_id": str(project_id)},
            )
        return project

    async def list_projects(
        self,
        user_id: UUID,
        *,
        include_environments: bool = True,
    ) -> tuple[list[UserProject], int]:
        """List user's projects with count.

        Args:
            user_id: User UUID.
            include_environments: If True, load environments for each project.

        Returns:
            Tuple of (projects list, total count).
        """
        projects = await project_repo.get_by_user(
            self.db, user_id, include_environments=include_environments
        )
        count = await project_repo.count(self.db, user_id)
        return projects, count

    async def create_project(
        self,
        user_id: UUID,
        data: UserProjectCreate,
    ) -> UserProject:
        """Create a new project.

        Fetches project name and organization from Logfire API using the read token.
        If this is the first project, it becomes the default.

        Args:
            user_id: User UUID.
            data: Project creation data.

        Returns:
            Created UserProject instance.

        Raises:
            AlreadyExistsError: If project with same name exists.
            ExternalServiceError: If Logfire API call fails.
        """
        # Fetch project info from Logfire API
        metadata_service = LogfireService(
            read_token=data.logfire_read_token,
            data_region=data.logfire_data_region,
            redis_client=self.redis_client,
        )
        token_info = await metadata_service.get_token_info()

        project_name = token_info.project_name
        organization_name = token_info.organization_name

        # Check if project with same name already exists
        existing = await project_repo.get_by_name(self.db, user_id, project_name)
        if existing:
            raise AlreadyExistsError(
                message="Project with this name already exists",
                details={"name": project_name},
            )

        project_count = await project_repo.count(self.db, user_id)
        is_default = data.is_default or project_count == 0

        return await project_repo.create(
            self.db,
            user_id=user_id,
            name=project_name,
            logfire_organization=organization_name,
            logfire_read_token=data.logfire_read_token,
            logfire_data_region=data.logfire_data_region,
            is_default=is_default,
        )

    async def create_project_with_sync(
        self,
        user_id: UUID,
        data: UserProjectCreate,
    ) -> tuple[UserProject, list[ProjectEnvironment]]:
        """Create project and immediately sync environments.

        Creates the project first, then attempts to sync environments
        from Logfire. If sync fails, the project is still created but
        environments list will be empty.

        Args:
            user_id: User UUID.
            data: Project creation data.

        Returns:
            Tuple of (created project, synced environments).
        """
        project = await self.create_project(user_id, data)

        try:
            environments = await self.sync_environments(project.id, user_id, force_refresh=True)
        except Exception as e:
            logger.warning(f"Failed to sync environments for new project {project.id}: {e}")
            environments = []

        return project, environments

    async def update_project(
        self,
        project_id: UUID,
        user_id: UUID,
        data: UserProjectUpdate,
    ) -> UserProject:
        """Update a project.

        If token is changed, refetches project name and organization from Logfire API.

        Args:
            project_id: Project UUID.
            user_id: User UUID (for ownership check).
            data: Update data.

        Returns:
            Updated UserProject instance.

        Raises:
            NotFoundError: If project not found.
            AlreadyExistsError: If new name already exists.
            ExternalServiceError: If Logfire API call fails when token is changed.
        """
        project = await self.get_project(project_id, user_id=user_id)

        update_data = data.model_dump(exclude_unset=True)

        # If token is being updated, fetch new project info
        if data.logfire_read_token and data.logfire_read_token != project.logfire_read_token:
            region = data.logfire_data_region or project.logfire_data_region
            metadata_service = LogfireService(
                read_token=data.logfire_read_token,
                data_region=region,
                redis_client=self.redis_client,
            )
            token_info = await metadata_service.get_token_info()

            # Check if new project name conflicts with existing
            if token_info.project_name != project.name:
                existing = await project_repo.get_by_name(self.db, user_id, token_info.project_name)
                if existing and existing.id != project_id:
                    raise AlreadyExistsError(
                        message="Project with this name already exists",
                        details={"name": token_info.project_name},
                    )

            update_data["name"] = token_info.project_name
            update_data["logfire_organization"] = token_info.organization_name

        return await project_repo.update(self.db, db_project=project, update_data=update_data)

    async def delete_project(self, project_id: UUID, user_id: UUID) -> bool:
        """Delete a project.

        Args:
            project_id: Project UUID.
            user_id: User UUID (for ownership check).

        Returns:
            True if deleted successfully.

        Raises:
            NotFoundError: If project not found.
        """
        await self.get_project(project_id, user_id=user_id)
        return await project_repo.delete(self.db, project_id)

    async def get_default_project(self, user_id: UUID) -> UserProject | None:
        """Get user's default project.

        Args:
            user_id: User UUID.

        Returns:
            Default UserProject or None if no default set.
        """
        return await project_repo.get_default(self.db, user_id)

    async def sync_environments(
        self,
        project_id: UUID,
        user_id: UUID,
        *,
        force_refresh: bool = False,
    ) -> list[ProjectEnvironment]:
        """Sync environments from Logfire for a project.

        Also refreshes project name and organization from Logfire API.

        Args:
            project_id: Project UUID.
            user_id: User UUID (for ownership check).
            force_refresh: If True, bypass Logfire cache.

        Returns:
            List of synced ProjectEnvironment instances.
        """
        project = await self.get_project(project_id, user_id=user_id, include_environments=True)

        metadata_service = LogfireService(
            read_token=project.logfire_read_token,
            data_region=project.logfire_data_region,
            redis_client=self.redis_client,
        )

        # Refresh project name and organization from token
        try:
            token_info = await metadata_service.get_token_info()
            if (
                token_info.project_name != project.name
                or token_info.organization_name != project.logfire_organization
            ):
                await project_repo.update(
                    self.db,
                    db_project=project,
                    update_data={
                        "name": token_info.project_name,
                        "logfire_organization": token_info.organization_name,
                    },
                )
        except Exception as e:
            logger.warning(f"Failed to refresh project info from token: {e}")

        environments, _ = await metadata_service.get_environments(force_refresh=force_refresh)

        return await project_repo.sync_environments(self.db, project_id, environments)

    async def update_default_environments(
        self,
        project_id: UUID,
        user_id: UUID,
        environment_names: list[str],
    ) -> list[ProjectEnvironment]:
        """Update which environments are marked as default.

        Args:
            project_id: Project UUID.
            user_id: User UUID (for ownership check).
            environment_names: List of environment names to mark as default.

        Returns:
            Updated list of ProjectEnvironment instances.

        Raises:
            NotFoundError: If project not found.
        """
        await self.get_project(project_id, user_id=user_id)
        return await project_repo.update_default_environments(
            self.db, project_id, environment_names
        )

    async def get_environments(
        self,
        project_id: UUID,
        user_id: UUID,
    ) -> list[ProjectEnvironment]:
        """Get environments for a project.

        Args:
            project_id: Project UUID.
            user_id: User UUID (for ownership check).

        Returns:
            List of ProjectEnvironment instances.

        Raises:
            NotFoundError: If project not found.
        """
        await self.get_project(project_id, user_id=user_id)
        return await project_repo.get_environments(self.db, project_id)
