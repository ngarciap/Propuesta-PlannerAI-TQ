"""Crear PLANES

Una fila por plan (país · línea · tipo venta · año) con sus operaciones en JSON, validadas con los esquemas Pydantic al guardar y al
leer: el plan siempre se lee y se escribe completo y las operaciones son de cinco tipos con campos distintos. VERSION sube en cada
guardado para rechazar el de quien abrió una versión anterior (concurrencia optimista). No se llama PLAN porque es palabra reservada
de T-SQL.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mssql
revision = 'd0c62ed755fb'
down_revision = 'b00a52688c6f'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('PLANES',
    sa.Column('ID', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('PAIS', sa.Unicode(length=80), nullable=False),
    sa.Column('LINEA', sa.Unicode(length=80), nullable=False),
    sa.Column('TIPO_VENTA', sa.Unicode(length=80), nullable=False),
    sa.Column('ANO', sa.Integer(), nullable=False),
    sa.Column('OPERACIONES', sa.UnicodeText(), nullable=False),
    sa.Column('VERSION', sa.Integer(), nullable=False),
    sa.Column('creadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('creadoPor', sa.Unicode(length=200), nullable=True),
    sa.Column('actualizadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('actualizadoPor', sa.Unicode(length=200), nullable=True),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_PLANES')),
    sa.UniqueConstraint('PAIS', 'LINEA', 'TIPO_VENTA', 'ANO', name=op.f('UQ_PLANES_PAIS_LINEA_TIPO_VENTA_ANO'))
    )


def downgrade() -> None:
    op.drop_table('PLANES')
