from datetime import datetime
from sqlalchemy import Column, MetaData, Unicode, event
from sqlalchemy.orm import DeclarativeBase
from common.audit import get_current_audit_user
from common.tipos_sql import FechaHora

class Base(DeclarativeBase):
    """Las restricciones llevan nombre propio: sin él, SQL Server inventa uno distinto en cada ambiente y una revisión posterior no puede referirse a él."""
    metadata = MetaData(naming_convention={
        "pk": "PK_%(table_name)s",
        "fk": "FK_%(table_name)s_%(column_0_N_name)s_%(referred_table_name)s",
        "uq": "UQ_%(table_name)s_%(column_0_N_name)s",
        "ix": "IX_%(table_name)s_%(column_0_N_name)s",
        "ck": "CK_%(table_name)s_%(constraint_name)s",
    })

class AuditableBase(Base):
    __abstract__ = True

    creadoEn = Column(FechaHora, nullable=True, default=datetime.now)
    creadoPor = Column(Unicode(200), nullable=True, default="system")
    actualizadoEn = Column(FechaHora, nullable=True, default=datetime.now)
    actualizadoPor = Column(Unicode(200), nullable=True, default="system")

@event.listens_for(AuditableBase, "before_insert", propagate=True)
def before_insert_listener(mapper, connection, target):
    user = get_current_audit_user()
    now = datetime.now()
    target.creadoPor = user
    target.creadoEn = now
    target.actualizadoPor = user
    target.actualizadoEn = now

@event.listens_for(AuditableBase, "before_update", propagate=True)
def before_update_listener(mapper, connection, target):
    user = get_current_audit_user()
    now = datetime.now()
    target.actualizadoPor = user
    target.actualizadoEn = now
