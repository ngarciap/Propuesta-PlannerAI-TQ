"""Relacionar los planes con sus dimensiones

La llave va por NOMBRE, que es único, y no por ID: PLANES conserva sus columnas y sus filas. ON UPDATE CASCADE porque un cargue puede corregir
las mayúsculas de un nombre. Un ambiente puede tener planes y aún no tener datos de mercados: los nombres que falten se agregan a las
dimensiones para que la llave se pueda crear. El downgrade retira las llaves y deja esos nombres.
"""
from alembic import op

revision = '4e1e59a7dd32'
down_revision = 'df70c156df49'
branch_labels = None
depends_on = None

LOTES = (
    "INSERT INTO DIM_PAIS (NOMBRE) SELECT DISTINCT PAIS FROM PLANES p WHERE NOT EXISTS (SELECT 1 FROM DIM_PAIS d WHERE d.NOMBRE = p.PAIS)",
    "INSERT INTO DIM_LINEA (NOMBRE) SELECT DISTINCT LINEA FROM PLANES p WHERE NOT EXISTS (SELECT 1 FROM DIM_LINEA d WHERE d.NOMBRE = p.LINEA)",
    "INSERT INTO DIM_TIPO_VENTA (NOMBRE) SELECT DISTINCT TIPO_VENTA FROM PLANES p "
    "WHERE NOT EXISTS (SELECT 1 FROM DIM_TIPO_VENTA d WHERE d.NOMBRE = p.TIPO_VENTA)",
)


def upgrade() -> None:
    for lote in LOTES:
        op.get_bind().exec_driver_sql(lote)
    op.create_foreign_key(op.f('FK_PLANES_PAIS_DIM_PAIS'), 'PLANES', 'DIM_PAIS', ['PAIS'], ['NOMBRE'], onupdate='CASCADE')
    op.create_foreign_key(op.f('FK_PLANES_LINEA_DIM_LINEA'), 'PLANES', 'DIM_LINEA', ['LINEA'], ['NOMBRE'], onupdate='CASCADE')
    op.create_foreign_key(op.f('FK_PLANES_TIPO_VENTA_DIM_TIPO_VENTA'), 'PLANES', 'DIM_TIPO_VENTA', ['TIPO_VENTA'], ['NOMBRE'], onupdate='CASCADE')


def downgrade() -> None:
    op.drop_constraint(op.f('FK_PLANES_TIPO_VENTA_DIM_TIPO_VENTA'), 'PLANES', type_='foreignkey')
    op.drop_constraint(op.f('FK_PLANES_LINEA_DIM_LINEA'), 'PLANES', type_='foreignkey')
    op.drop_constraint(op.f('FK_PLANES_PAIS_DIM_PAIS'), 'PLANES', type_='foreignkey')
