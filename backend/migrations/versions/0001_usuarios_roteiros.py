"""Cria usuários, sessões e roteiros com integridade referencial."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "usuarios",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("nome", sa.String(120), nullable=False),
        sa.Column("email", sa.String(254), unique=True, nullable=True),
        sa.Column("senha_hash", sa.Text(), nullable=True),
        sa.Column("google_sub", sa.String(255), unique=True, nullable=True),
        sa.Column("foto", sa.Text(), nullable=False),
        sa.Column("visitante", sa.Boolean(), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "sessoes",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("usuario_id", sa.String(32), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expira_em", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sessoes_usuario_id", "sessoes", ["usuario_id"])
    op.create_table(
        "roteiros",
        sa.Column("id", sa.String(32), primary_key=True),
        sa.Column("usuario_id", sa.String(32), sa.ForeignKey("usuarios.id", ondelete="CASCADE"), nullable=False),
        sa.Column("origem", sa.String(100), nullable=False),
        sa.Column("destino", sa.String(100), nullable=False),
        sa.Column("dados", sa.JSON().with_variant(postgresql.JSONB(), "postgresql"), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_roteiros_usuario_id", "roteiros", ["usuario_id"])


def downgrade():
    op.drop_index("ix_roteiros_usuario_id", table_name="roteiros")
    op.drop_table("roteiros")
    op.drop_index("ix_sessoes_usuario_id", table_name="sessoes")
    op.drop_table("sessoes")
    op.drop_table("usuarios")
