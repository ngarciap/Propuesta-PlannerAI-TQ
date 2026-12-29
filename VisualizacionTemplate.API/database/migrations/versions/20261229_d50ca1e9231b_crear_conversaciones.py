"""Crear CONVERSACIONES

Una fila por chat del asistente y usuario. USUARIO es el `sub` del token, no el nombre, que puede cambiar. CLAVE la genera el navegador y
es única por usuario: dos usuarios con la misma clave tienen filas distintas y ninguno alcanza la del otro. CONTENIDO guarda en JSON los
mensajes y las propuestas, que siempre se leen y escriben completos. ULTIMO_MENSAJE decide qué chat se borra al pasar de cinco; no
sirve actualizadoEn porque también cambia al renombrar.
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mssql
revision = 'd50ca1e9231b'
down_revision = 'ed4a8130c829'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('CONVERSACIONES',
    sa.Column('ID', sa.BigInteger(), sa.Identity(always=False), nullable=False),
    sa.Column('USUARIO', sa.Unicode(length=200), nullable=False),
    sa.Column('CLAVE', sa.Unicode(length=36), nullable=False),
    sa.Column('TITULO', sa.Unicode(length=80), nullable=False),
    sa.Column('CONTENIDO', sa.UnicodeText(), nullable=False),
    sa.Column('ULTIMO_MENSAJE', mssql.DATETIME2(), nullable=False),
    sa.Column('creadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('creadoPor', sa.Unicode(length=200), nullable=True),
    sa.Column('actualizadoEn', mssql.DATETIME2(), nullable=True),
    sa.Column('actualizadoPor', sa.Unicode(length=200), nullable=True),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_CONVERSACIONES')),
    sa.UniqueConstraint('USUARIO', 'CLAVE', name=op.f('UQ_CONVERSACIONES_USUARIO_CLAVE'))
    )


def downgrade() -> None:
    op.drop_table('CONVERSACIONES')
