"""Add openrouter_api_key to users

Revision ID: a1b2c3d4e5f6
Revises: 9e3a22d94977
Create Date: 2025-12-26 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "a1b2c3d4e5f6"
down_revision: str | None = "9e3a22d94977"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column("users", sa.Column("openrouter_api_key", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "openrouter_api_key")
