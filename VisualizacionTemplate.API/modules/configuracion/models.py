from sqlalchemy import Column, Integer, Unicode

from common.base_model import AuditableBase


class CorteReales(AuditableBase):
    __tablename__ = "CORTE_REALES"

    id = Column("ID", Integer, primary_key=True, autoincrement=False)
    periodo = Column("PERIODO", Unicode(7), nullable=True)
    version = Column("VERSION", Integer, nullable=False)
