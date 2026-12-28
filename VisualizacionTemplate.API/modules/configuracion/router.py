from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.database import get_db
from core.limites import limiter
from core.response import ApiResponse
from modules.configuracion import schemas as s
from modules.configuracion import service
from modules.parquet_upload.router import solo_en_mock

router = APIRouter(
    prefix="/Configuracion", tags=["Configuracion"],
    dependencies=[Depends(solo_en_mock), Depends(exige_rol(roles.ADMINISTRADOR))],
)


@router.get("/corte", response_model=ApiResponse[s.Corte])
def obtener_corte(db: Session | None = Depends(get_db)):
    try:
        return ApiResponse.ok(data=service.obtener_corte(settings.BE_PARQUET_DIR, db))
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.put("/corte", response_model=ApiResponse[s.Corte])
@limiter.limit(settings.BE_LIMITE_ESCRITURA)
def guardar_corte(request: Request, solicitud: s.SolicitudCorte, db: Session | None = Depends(get_db)):
    if db is None:
        raise HTTPException(status_code=503, detail="Guardar el corte no está disponible en este ambiente.")
    try:
        return ApiResponse.ok(data=service.guardar_corte(settings.BE_PARQUET_DIR, db, solicitud), message="Corte guardado.")
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except service.CorteInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except service.CorteEnConflicto as e:
        raise HTTPException(status_code=409, detail=str(e))
