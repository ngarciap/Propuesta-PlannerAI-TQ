"""Crear FECHA_CARGUE

Tabla de control del cargue: el ETL inserta una fila al terminar cada cargue y la API compara MAX(FECHA) para invalidar su caché
(skill opt-backend-cache-l1l2). Existe desde la primera revisión para que la API nunca la consulte sin que exista.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mssql

revision = 'b00a52688c6f'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('FECHA_CARGUE',
    sa.Column('ID', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('FECHA', mssql.DATETIME2(), server_default=sa.text('sysdatetime()'), nullable=False),
    sa.Column('ORIGEN', sa.Unicode(length=50), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_FECHA_CARGUE'))
    )


def downgrade() -> None:
    op.drop_table('FECHA_CARGUE')
