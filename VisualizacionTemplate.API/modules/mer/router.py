from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.database import get_db
from core.response import ApiResponse
from modules.mer import service
from modules.mer.schemas import Esquema
from modules.planeacion.service import ruta_base

router = APIRouter(prefix="/Mer", tags=["MER"], dependencies=[Depends(exige_rol(roles.ADMINISTRADOR))])


@router.get("/esquema", response_model=ApiResponse[Esquema])
def obtener_esquema(db: Session | None = Depends(get_db)):
    ruta = ruta_base(settings.BE_PARQUET_DIR) if settings.BE_USE_MOCK == "BACK_MOCK" else None
    return ApiResponse.ok(data=service.obtener_esquema(db, ruta))
