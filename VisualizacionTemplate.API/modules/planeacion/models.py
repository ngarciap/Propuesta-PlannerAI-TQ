from sqlalchemy import BigInteger, Column, Identity, Integer, Unicode, UnicodeText, UniqueConstraint

from common.base_model import AuditableBase


class Plan(AuditableBase):
    __tablename__ = "PLANES"
    __table_args__ = (UniqueConstraint("PAIS", "LINEA", "TIPO_VENTA", "ANO"),)

    id = Column("ID", BigInteger, Identity(), primary_key=True)
    pais = Column("PAIS", Unicode(80), nullable=False)
    linea = Column("LINEA", Unicode(80), nullable=False)
    tipo_venta = Column("TIPO_VENTA", Unicode(80), nullable=False)
    ano = Column("ANO", Integer, nullable=False)
    operaciones = Column("OPERACIONES", UnicodeText, nullable=False)
    version = Column("VERSION", Integer, nullable=False)
