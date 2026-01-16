import asyncio
from uuid import uuid4

import click
from sqlalchemy import select, update

from app.commands import command, error, info, success, warning
from app.db.models.conversation import Conversation
from app.db.models.project import UserProject
from app.db.models.user import User
from app.db.session import async_session_maker


async def migrate_user_to_project(db, user: User) -> UserProject | None:
    """Create a default project from user's legacy token."""
    if not user.logfire_read_token:
        return None

    # Check if user already has projects
    existing = await db.execute(select(UserProject).where(UserProject.user_id == user.id))
    if existing.scalar_one_or_none():
        return None

    # Create default project
    project = UserProject(
        id=uuid4(),
        user_id=user.id,
        name="My Project",
        logfire_read_token=user.logfire_read_token,
        logfire_data_region="us",
        is_default=True,
    )
    db.add(project)
    await db.flush()

    return project


async def migrate_conversations(db, user_id, project_id) -> int:
    """Assign existing conversations to user's default project."""
    result = await db.execute(
        update(Conversation)
        .where(
            Conversation.user_id == user_id,
            Conversation.project_id.is_(None),
        )
        .values(project_id=project_id)
    )
    return result.rowcount


async def run_migration(dry_run: bool = False):
    """Run the full migration."""
    async with async_session_maker() as db:
        # Get all users with tokens
        result = await db.execute(select(User).where(User.logfire_read_token.isnot(None)))
        users = result.scalars().all()

        total_projects = 0
        total_conversations = 0
        skipped_users = 0

        for user in users:
            project = await migrate_user_to_project(db, user)
            if project:
                total_projects += 1
                conv_count = await migrate_conversations(db, user.id, project.id)
                total_conversations += conv_count
                info(f"  User {user.email}: created project, migrated {conv_count} conversations")
            else:
                skipped_users += 1

        if dry_run:
            await db.rollback()
            warning("DRY RUN - changes were not committed")
        else:
            await db.commit()
            success("Changes committed to database")

        return {
            "users_found": len(users),
            "projects_created": total_projects,
            "conversations_migrated": total_conversations,
            "users_skipped": skipped_users,
        }


@command("migrate-projects", help="Migrate existing users to project system")
@click.option("--dry-run", is_flag=True, help="Show what would be done without making changes")
def migrate_projects(dry_run: bool):
    """Migrate existing users with logfire tokens to new project system."""
    info("Starting migration to projects...")
    if dry_run:
        warning("DRY RUN MODE - no changes will be made")

    try:
        stats = asyncio.run(run_migration(dry_run=dry_run))

        info("")
        info("Migration summary:")
        info(f"  Users found with tokens: {stats['users_found']}")
        info(f"  Projects created: {stats['projects_created']}")
        info(f"  Conversations migrated: {stats['conversations_migrated']}")
        info(f"  Users skipped (already have projects): {stats['users_skipped']}")

        if stats["projects_created"] > 0 or stats["conversations_migrated"] > 0:
            success("Migration completed successfully!")
        else:
            info("Nothing to migrate.")

    except Exception as e:
        error(f"Migration failed: {e}")
        raise click.Abort() from e
