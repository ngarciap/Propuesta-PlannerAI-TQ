import json
import logging
from datetime import datetime
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from modules.asistente import schemas as a
from modules.asistente.models import Conversacion

logger = logging.getLogger(__name__)

MAX_CONVERSACIONES = 5
_RECIENTES = (Conversacion.ultimo_mensaje.desc(), Conversacion.id.desc())


def listar(db: Session, usuario: str) -> list[a.ConversacionGuardada]:
    filas = db.scalars(select(Conversacion).where(Conversacion.usuario == usuario).order_by(*_RECIENTES).limit(MAX_CONVERSACIONES))
    guardadas = []
    for fila in filas:
        try:
            contenido = a.ContenidoConversacion.model_validate_json(fila.contenido)
        except ValidationError:
            logger.warning("El chat %s no cumple el esquema vigente y no se muestra", fila.clave)
            continue
        guardadas.append(a.ConversacionGuardada(id=UUID(fila.clave), titulo=fila.titulo, **dict(contenido)))
    return guardadas


def guardar(db: Session, usuario: str, clave: UUID, solicitud: a.SolicitudGuardarConversacion) -> None:
    fila = db.scalars(
        select(Conversacion).where(Conversacion.usuario == usuario, Conversacion.clave == str(clave)).with_for_update()
    ).one_or_none()
    contenido = a.ContenidoConversacion(**dict(solicitud)).model_dump_json()
    if fila is None:
        fila = Conversacion(usuario=usuario, clave=str(clave), ultimo_mensaje=datetime.now())
        db.add(fila)
    elif json.loads(fila.contenido)["mensajes"] != json.loads(contenido)["mensajes"]:
        fila.ultimo_mensaje = datetime.now()
    fila.titulo = solicitud.titulo
    fila.contenido = contenido
    db.flush()
    vigentes = db.scalars(select(Conversacion.id).where(Conversacion.usuario == usuario).order_by(*_RECIENTES).limit(MAX_CONVERSACIONES)).all()
    db.execute(delete(Conversacion).where(Conversacion.usuario == usuario, Conversacion.id.not_in(vigentes)))
    db.commit()


def eliminar(db: Session, usuario: str, clave: UUID) -> None:
    db.execute(delete(Conversacion).where(Conversacion.usuario == usuario, Conversacion.clave == str(clave)))
    db.commit()
