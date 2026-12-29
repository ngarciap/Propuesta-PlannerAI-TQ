from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol, get_current_user
from core.config import settings
from core.database import get_db
from core.response import ApiResponse
from modules.asistente import conversaciones, llm
from modules.asistente import schemas as a
from modules.asistente import service
from modules.configuracion.service import leer_base
from modules.parquet_upload.router import solo_en_mock
from modules.planeacion import service as plan

router = APIRouter(
    prefix="/Asistente", tags=["Asistente"],
    dependencies=[Depends(solo_en_mock), Depends(exige_rol(roles.PLANNER))],
)


@router.post("/mensaje", response_model=ApiResponse[a.RespuestaAsistente])
def mensaje(solicitud: a.SolicitudMensaje, db: Session | None = Depends(get_db), usuario: dict = Depends(get_current_user)):
    try:
        respuesta = service.responder(leer_base(settings.BE_PARQUET_DIR, db), solicitud,
                                      cliente=llm.crear_cliente(settings), modelo=settings.BE_LLM_MODELO, roles=usuario["roles"])
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except plan.ContextoInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except plan.ContradiccionError as e:
        raise HTTPException(status_code=422, detail=" ".join(e.errores))
    return ApiResponse.ok(data=respuesta)


def _sesion(db: Session | None = Depends(get_db)) -> Session:
    if db is None:
        raise HTTPException(status_code=503, detail="El guardado de chats no está disponible en este ambiente.")
    return db


def _dueno(usuario: dict = Depends(get_current_user)) -> str:
    if not usuario.get("sub"):
        raise HTTPException(status_code=403, detail="El token no identifica al usuario dueño de los chats.")
    return usuario["sub"]


@router.get("/conversaciones", response_model=ApiResponse[list[a.ConversacionGuardada]])
def listar_conversaciones(db: Session = Depends(_sesion), dueno: str = Depends(_dueno)):
    return ApiResponse.ok(data=conversaciones.listar(db, dueno))


@router.put("/conversaciones/{clave}", response_model=ApiResponse[None])
def guardar_conversacion(clave: UUID, solicitud: a.SolicitudGuardarConversacion, db: Session = Depends(_sesion), dueno: str = Depends(_dueno)):
    conversaciones.guardar(db, dueno, clave, solicitud)
    return ApiResponse.ok(message="Chat guardado.")


@router.delete("/conversaciones/{clave}", response_model=ApiResponse[None])
def eliminar_conversacion(clave: UUID, db: Session = Depends(_sesion), dueno: str = Depends(_dueno)):
    conversaciones.eliminar(db, dueno, clave)
    return ApiResponse.ok(message="Chat eliminado.")
