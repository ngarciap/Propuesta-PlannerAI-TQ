"""Crear los datos de mercados

Línea, mercado y marca son llaves independientes de los hechos: ninguna dimensión apunta a otra, porque en los datos reales una marca puede
estar en varios mercados y un mercado en varias líneas. FACT_MERCADO guarda el tamaño del mercado una sola vez y no por marca. ESCENARIO es
una fila para que una revisión nueva no agregue columnas; sus valores los limita un CHECK. INVENTARIO admite negativos, que llegan de la
fuente por ajustes. Una marca sin su mercado no se impide: el cargue la reporta.
"""
import sqlalchemy as sa
from alembic import op

revision = 'df70c156df49'
down_revision = 'd50ca1e9231b'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('DIM_LINEA',
    sa.Column('ID', sa.Integer(), sa.Identity(always=False), nullable=False),
    sa.Column('NOMBRE', sa.Unicode(length=80), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_DIM_LINEA')),
    sa.UniqueConstraint('NOMBRE', name=op.f('UQ_DIM_LINEA_NOMBRE'))
    )
    op.create_table('DIM_MARCA',
    sa.Column('ES_TQ', sa.Boolean(), nullable=False),
    sa.Column('ID', sa.Integer(), sa.Identity(always=False), nullable=False),
    sa.Column('NOMBRE', sa.Unicode(length=80), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_DIM_MARCA')),
    sa.UniqueConstraint('NOMBRE', name=op.f('UQ_DIM_MARCA_NOMBRE'))
    )
    op.create_table('DIM_MERCADO',
    sa.Column('ID', sa.Integer(), sa.Identity(always=False), nullable=False),
    sa.Column('NOMBRE', sa.Unicode(length=80), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_DIM_MERCADO')),
    sa.UniqueConstraint('NOMBRE', name=op.f('UQ_DIM_MERCADO_NOMBRE'))
    )
    op.create_table('DIM_PAIS',
    sa.Column('ID', sa.Integer(), sa.Identity(always=False), nullable=False),
    sa.Column('NOMBRE', sa.Unicode(length=80), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_DIM_PAIS')),
    sa.UniqueConstraint('NOMBRE', name=op.f('UQ_DIM_PAIS_NOMBRE'))
    )
    op.create_table('DIM_TIPO_VENTA',
    sa.Column('ID', sa.Integer(), sa.Identity(always=False), nullable=False),
    sa.Column('NOMBRE', sa.Unicode(length=80), nullable=False),
    sa.PrimaryKeyConstraint('ID', name=op.f('PK_DIM_TIPO_VENTA')),
    sa.UniqueConstraint('NOMBRE', name=op.f('UQ_DIM_TIPO_VENTA_NOMBRE'))
    )
    op.create_table('FACT_MARCA',
    sa.Column('PERIODO', sa.Unicode(length=7), nullable=False),
    sa.Column('PAIS_ID', sa.Integer(), nullable=False),
    sa.Column('LINEA_ID', sa.Integer(), nullable=False),
    sa.Column('MERCADO_ID', sa.Integer(), nullable=False),
    sa.Column('MARCA_ID', sa.Integer(), nullable=False),
    sa.Column('TIPO_VENTA_ID', sa.Integer(), nullable=False),
    sa.Column('ESCENARIO', sa.Unicode(length=10), nullable=False),
    sa.Column('EVACUACION', sa.Numeric(precision=18, scale=4), nullable=True),
    sa.Column('COLOCACION', sa.Numeric(precision=18, scale=4), nullable=True),
    sa.Column('INVENTARIO', sa.Numeric(precision=18, scale=4), nullable=True),
    sa.Column('CARGUE_ID', sa.BigInteger(), nullable=False),
    sa.CheckConstraint("ESCENARIO IN ('REAL', 'FCST', 'PPTO', 'REV1', 'REV2', 'REV3', 'REV4', 'EPM')", name=op.f('CK_FACT_MARCA_ESCENARIO')),
    sa.CheckConstraint("PERIODO LIKE '[12][0-9][0-9][0-9]-0[1-9]' OR PERIODO LIKE '[12][0-9][0-9][0-9]-1[0-2]'", name=op.f('CK_FACT_MARCA_PERIODO')),
    sa.CheckConstraint('COLOCACION >= 0', name=op.f('CK_FACT_MARCA_COLOCACION')),
    sa.CheckConstraint('EVACUACION >= 0', name=op.f('CK_FACT_MARCA_EVACUACION')),
    sa.ForeignKeyConstraint(['CARGUE_ID'], ['FECHA_CARGUE.ID'], name=op.f('FK_FACT_MARCA_CARGUE_ID_FECHA_CARGUE')),
    sa.ForeignKeyConstraint(['LINEA_ID'], ['DIM_LINEA.ID'], name=op.f('FK_FACT_MARCA_LINEA_ID_DIM_LINEA')),
    sa.ForeignKeyConstraint(['MARCA_ID'], ['DIM_MARCA.ID'], name=op.f('FK_FACT_MARCA_MARCA_ID_DIM_MARCA')),
    sa.ForeignKeyConstraint(['MERCADO_ID'], ['DIM_MERCADO.ID'], name=op.f('FK_FACT_MARCA_MERCADO_ID_DIM_MERCADO')),
    sa.ForeignKeyConstraint(['PAIS_ID'], ['DIM_PAIS.ID'], name=op.f('FK_FACT_MARCA_PAIS_ID_DIM_PAIS')),
    sa.ForeignKeyConstraint(['TIPO_VENTA_ID'], ['DIM_TIPO_VENTA.ID'], name=op.f('FK_FACT_MARCA_TIPO_VENTA_ID_DIM_TIPO_VENTA')),
    sa.PrimaryKeyConstraint('PERIODO', 'PAIS_ID', 'LINEA_ID', 'MERCADO_ID', 'MARCA_ID', 'TIPO_VENTA_ID', 'ESCENARIO', name=op.f('PK_FACT_MARCA'))
    )
    op.create_table('FACT_MERCADO',
    sa.Column('PERIODO', sa.Unicode(length=7), nullable=False),
    sa.Column('PAIS_ID', sa.Integer(), nullable=False),
    sa.Column('LINEA_ID', sa.Integer(), nullable=False),
    sa.Column('MERCADO_ID', sa.Integer(), nullable=False),
    sa.Column('TIPO_VENTA_ID', sa.Integer(), nullable=False),
    sa.Column('ESCENARIO', sa.Unicode(length=10), nullable=False),
    sa.Column('MERCADO', sa.Numeric(precision=18, scale=4), nullable=False),
    sa.Column('CARGUE_ID', sa.BigInteger(), nullable=False),
    sa.CheckConstraint("ESCENARIO IN ('REAL', 'FCST', 'PPTO', 'REV1', 'REV2', 'REV3', 'REV4', 'EPM')", name=op.f('CK_FACT_MERCADO_ESCENARIO')),
    sa.CheckConstraint("PERIODO LIKE '[12][0-9][0-9][0-9]-0[1-9]' OR PERIODO LIKE '[12][0-9][0-9][0-9]-1[0-2]'", name=op.f('CK_FACT_MERCADO_PERIODO')),
    sa.CheckConstraint('MERCADO >= 0', name=op.f('CK_FACT_MERCADO_MERCADO')),
    sa.ForeignKeyConstraint(['CARGUE_ID'], ['FECHA_CARGUE.ID'], name=op.f('FK_FACT_MERCADO_CARGUE_ID_FECHA_CARGUE')),
    sa.ForeignKeyConstraint(['LINEA_ID'], ['DIM_LINEA.ID'], name=op.f('FK_FACT_MERCADO_LINEA_ID_DIM_LINEA')),
    sa.ForeignKeyConstraint(['MERCADO_ID'], ['DIM_MERCADO.ID'], name=op.f('FK_FACT_MERCADO_MERCADO_ID_DIM_MERCADO')),
    sa.ForeignKeyConstraint(['PAIS_ID'], ['DIM_PAIS.ID'], name=op.f('FK_FACT_MERCADO_PAIS_ID_DIM_PAIS')),
    sa.ForeignKeyConstraint(['TIPO_VENTA_ID'], ['DIM_TIPO_VENTA.ID'], name=op.f('FK_FACT_MERCADO_TIPO_VENTA_ID_DIM_TIPO_VENTA')),
    sa.PrimaryKeyConstraint('PERIODO', 'PAIS_ID', 'LINEA_ID', 'MERCADO_ID', 'TIPO_VENTA_ID', 'ESCENARIO', name=op.f('PK_FACT_MERCADO'))
    )


def downgrade() -> None:
    op.drop_table('FACT_MERCADO')
    op.drop_table('FACT_MARCA')
    op.drop_table('DIM_TIPO_VENTA')
    op.drop_table('DIM_PAIS')
    op.drop_table('DIM_MERCADO')
    op.drop_table('DIM_MARCA')
    op.drop_table('DIM_LINEA')
