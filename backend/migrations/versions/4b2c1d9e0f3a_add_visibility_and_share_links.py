"""Add visibility flags and ShareLink tables

Revision ID: 4b2c1d9e0f3a
Revises: 31a8f9c0b2d4
Create Date: 2026-12-14 11:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.types import TypeDecorator, CHAR
from sqlalchemy.dialects.postgresql import UUID as PG_UUID


class GUID(TypeDecorator):
    """Platform-independent GUID type."""
    impl = CHAR
    cache_ok = True

    def load_dialect_impl(self, dialect):
        if dialect.name == "postgresql":
            return dialect.type_descriptor(PG_UUID(as_uuid=True))
        return dialect.type_descriptor(CHAR(36))


revision: str = "4b2c1d9e0f3a"
down_revision: Union[str, Sequence[str], None] = "31a8f9c0b2d4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("users", sa.Column("open_to_opportunities", sa.Boolean(), nullable=True, server_default=sa.true()))
    op.add_column("users", sa.Column("public_directory_opt_in", sa.Boolean(), nullable=True, server_default=sa.true()))
    op.add_column("projects", sa.Column("visibility", sa.String(length=20), nullable=True, server_default="PUBLIC"))
    op.add_column("ideas", sa.Column("visibility", sa.String(length=20), nullable=True, server_default="PUBLIC"))
    op.add_column("resumes", sa.Column("visibility", sa.String(length=20), nullable=True, server_default="PUBLIC"))

    op.create_table(
        "share_links",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("user_id", GUID(), nullable=False),
        sa.Column("slug", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("target_role", sa.String(length=255), nullable=True),
        sa.Column("job_description", sa.Text(), nullable=True),
        sa.Column("resume_id", GUID(), nullable=True),
        sa.Column("recipient_name", sa.String(length=255), nullable=True),
        sa.Column("recipient_org", sa.String(length=255), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=True, server_default=sa.true()),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("view_count", sa.Integer(), nullable=True, server_default="0"),
        sa.Column("last_viewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["resume_id"], ["resumes.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("slug"),
    )
    op.create_index("ix_share_links_slug", "share_links", ["slug"], unique=True)

    op.create_table(
        "share_link_events",
        sa.Column("id", GUID(), nullable=False),
        sa.Column("share_link_id", GUID(), nullable=False),
        sa.Column("event_type", sa.String(length=50), nullable=False),
        sa.Column("metadata_json", sa.JSON(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(["share_link_id"], ["share_links.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )


def downgrade() -> None:
    op.drop_table("share_link_events")
    op.drop_index("ix_share_links_slug", table_name="share_links")
    op.drop_table("share_links")
    op.drop_column("resumes", "visibility")
    op.drop_column("ideas", "visibility")
    op.drop_column("projects", "visibility")
    op.drop_column("users", "public_directory_opt_in")
    op.drop_column("users", "open_to_opportunities")
