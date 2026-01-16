"""Add pydantic_ai_gateway_key to users

Revision ID: e5c888e08e22
Revises: d4b777d97d11
Create Date: 2026-01-14 12:00:00.000000

"""

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e5c888e08e22"
down_revision: str | None = "d4b777d97d11"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "users", sa.Column("pydantic_ai_gateway_key", sa.String(length=500), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("users", "pydantic_ai_gateway_key")
