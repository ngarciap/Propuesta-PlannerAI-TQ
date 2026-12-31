from sqlalchemy import BigInteger, Column, ForeignKey, Identity, Integer, Unicode, UnicodeText, UniqueConstraint

from common.base_model import AuditableBase
from modules.cargue.models import DimLinea, DimPais, DimTipoVenta, Dimension


def _nombre_de(dimension: type[Dimension]) -> Column:
    return Column(
        dimension.__tablename__.removeprefix("DIM_"), Unicode(80), ForeignKey(dimension.nombre, onupdate="CASCADE"), nullable=False)


class Plan(AuditableBase):
    __tablename__ = "PLANES"
    __table_args__ = (UniqueConstraint("PAIS", "LINEA", "TIPO_VENTA", "ANO"),)

    id = Column("ID", BigInteger, Identity(), primary_key=True)
    pais = _nombre_de(DimPais)
    linea = _nombre_de(DimLinea)
    tipo_venta = _nombre_de(DimTipoVenta)
    ano = Column("ANO", Integer, nullable=False)
    operaciones = Column("OPERACIONES", UnicodeText, nullable=False)
    version = Column("VERSION", Integer, nullable=False)
