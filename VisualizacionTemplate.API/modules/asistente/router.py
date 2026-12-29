from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol, get_current_user
from core.config import settings
from core.database import get_db
from core.response import ApiResponse
from modules.asistente import llm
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
