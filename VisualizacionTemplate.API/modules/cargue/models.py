from sqlalchemy import BigInteger, Boolean, CheckConstraint, Column, ForeignKey, Identity, Integer, Numeric, Unicode, func

from common.base_model import Base
from common.tipos_sql import FechaHora

ESCENARIOS = ("REAL", "FCST", "PPTO", "REV1", "REV2", "REV3", "REV4", "EPM")


class FechaCargue(Base):
    __tablename__ = "FECHA_CARGUE"

    id = Column("ID", BigInteger, Identity(), primary_key=True)
    fecha = Column("FECHA", FechaHora, nullable=False, server_default=func.sysdatetime())
    origen = Column("ORIGEN", Unicode(50), nullable=False)


class Dimension(Base):
    __abstract__ = True

    id = Column("ID", Integer, Identity(), primary_key=True)
    nombre = Column("NOMBRE", Unicode(80), nullable=False, unique=True)


class DimPais(Dimension):
    __tablename__ = "DIM_PAIS"


class DimLinea(Dimension):
    __tablename__ = "DIM_LINEA"


class DimMercado(Dimension):
    __tablename__ = "DIM_MERCADO"


class DimMarca(Dimension):
    __tablename__ = "DIM_MARCA"

    es_tq = Column("ES_TQ", Boolean, nullable=False)


class DimTipoVenta(Dimension):
    __tablename__ = "DIM_TIPO_VENTA"


def _llave(dimension: type[Dimension]) -> Column:
    return Column(f"{dimension.__tablename__.removeprefix('DIM_')}_ID", ForeignKey(dimension.id), primary_key=True)


def _escenario() -> Column:
    return Column("ESCENARIO", Unicode(10), primary_key=True)


def _restricciones(*medidas: str) -> tuple[CheckConstraint, ...]:
    return (
        CheckConstraint("PERIODO LIKE '[12][0-9][0-9][0-9]-0[1-9]' OR PERIODO LIKE '[12][0-9][0-9][0-9]-1[0-2]'", name="PERIODO"),
        CheckConstraint(f"ESCENARIO IN ({', '.join(repr(e) for e in ESCENARIOS)})", name="ESCENARIO"),
        *(CheckConstraint(f"{m} >= 0", name=m) for m in medidas),
    )


class FactMercado(Base):
    __tablename__ = "FACT_MERCADO"
    __table_args__ = _restricciones("MERCADO")

    periodo = Column("PERIODO", Unicode(7), primary_key=True)
    pais_id = _llave(DimPais)
    linea_id = _llave(DimLinea)
    mercado_id = _llave(DimMercado)
    tipo_venta_id = _llave(DimTipoVenta)
    escenario = _escenario()
    tamano = Column("MERCADO", Numeric(18, 4), nullable=False)
    cargue_id = Column("CARGUE_ID", ForeignKey(FechaCargue.id), nullable=False)


class FactMarca(Base):
    __tablename__ = "FACT_MARCA"
    __table_args__ = _restricciones("EVACUACION", "COLOCACION")

    periodo = Column("PERIODO", Unicode(7), primary_key=True)
    pais_id = _llave(DimPais)
    linea_id = _llave(DimLinea)
    mercado_id = _llave(DimMercado)
    marca_id = _llave(DimMarca)
    tipo_venta_id = _llave(DimTipoVenta)
    escenario = _escenario()
    evacuacion = Column("EVACUACION", Numeric(18, 4), nullable=True)
    colocacion = Column("COLOCACION", Numeric(18, 4), nullable=True)
    inventario = Column("INVENTARIO", Numeric(18, 4), nullable=True)
    cargue_id = Column("CARGUE_ID", ForeignKey(FechaCargue.id), nullable=False)
