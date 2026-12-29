from sqlalchemy import BigInteger, Column, Identity, Unicode, UnicodeText, UniqueConstraint

from common.base_model import AuditableBase
from common.tipos_sql import FechaHora


class Conversacion(AuditableBase):
    __tablename__ = "CONVERSACIONES"
    __table_args__ = (UniqueConstraint("USUARIO", "CLAVE"),)

    id = Column("ID", BigInteger, Identity(), primary_key=True)
    usuario = Column("USUARIO", Unicode(200), nullable=False)
    clave = Column("CLAVE", Unicode(36), nullable=False)
    titulo = Column("TITULO", Unicode(80), nullable=False)
    contenido = Column("CONTENIDO", UnicodeText, nullable=False)
    ultimo_mensaje = Column("ULTIMO_MENSAJE", FechaHora, nullable=False)
