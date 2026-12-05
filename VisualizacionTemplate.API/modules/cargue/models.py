from sqlalchemy import BigInteger, Column, Identity, Unicode, func

from common.base_model import Base
from common.tipos_sql import FechaHora


class FechaCargue(Base):
    __tablename__ = "FECHA_CARGUE"

    id = Column("ID", BigInteger, Identity(), primary_key=True)
    fecha = Column("FECHA", FechaHora, nullable=False, server_default=func.sysdatetime())
    origen = Column("ORIGEN", Unicode(50), nullable=False)
