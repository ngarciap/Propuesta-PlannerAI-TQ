"""Crear CORTE_REALES

Una sola fila (ID = 1) con el último mes que se toma como real en toda la aplicación. PERIODO vacío es «Automático»: rige el último mes
con real cargado. La llave no es IDENTITY para que dos primeros guardados simultáneos choquen en vez de dejar dos cortes. VERSION sube en
cada guardado para rechazar el de quien abrió una versión anterior.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mssql
revision = 'ed4a8130c829'
down_revision = 'd0c62ed755fb'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('CORTE_REALES',
    sa.Column('ID', sa.Integer(), autoincrement=False, nullable=False),
    sa.Column('PERIODO', sa.Unicode(length=7), nullable=True),
    sa.Column('VERSION', sa.Integer(), nullable=False),
    sa.Column('creadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('creadoPor', sa.Unicode(length=200), nullable=True),
    sa.Column('actualizadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('actualizadoPor', sa.Unicode(length=200), nullable=True),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_CORTE_REALES'))
    )


def downgrade() -> None:
    op.drop_table('CORTE_REALES')
