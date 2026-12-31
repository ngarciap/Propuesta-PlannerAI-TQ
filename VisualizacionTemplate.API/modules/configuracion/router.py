from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.limites import limiter
from core.response import ApiResponse
from modules.cargue.memoria import SinDatos
from modules.configuracion import schemas as s
from modules.configuracion import service
from modules.configuracion.dependencias import sesion

router = APIRouter(
    prefix="/Configuracion", tags=["Configuracion"],
    dependencies=[Depends(exige_rol(roles.ADMINISTRADOR))],
)


@router.get("/corte", response_model=ApiResponse[s.Corte])
def obtener_corte(db: Session = Depends(sesion)):
    try:
        return ApiResponse.ok(data=service.obtener_corte(db))
    except SinDatos as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.put("/corte", response_model=ApiResponse[s.Corte])
@limiter.limit(settings.BE_LIMITE_ESCRITURA)
def guardar_corte(request: Request, solicitud: s.SolicitudCorte, db: Session = Depends(sesion)):
    try:
        return ApiResponse.ok(data=service.guardar_corte(db, solicitud), message="Corte guardado.")
    except SinDatos as e:
        raise HTTPException(status_code=404, detail=str(e))
    except service.CorteInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except service.CorteEnConflicto as e:
        raise HTTPException(status_code=409, detail=str(e))
