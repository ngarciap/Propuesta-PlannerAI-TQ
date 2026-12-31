import io
import logging

import pandas as pd
from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.limites import limiter
from core.response import ApiResponse
from modules.cargue import service
from modules.cargue.schemas import ResumenCargue
from modules.configuracion.dependencias import sesion

logger = logging.getLogger(__name__)

LECTORES = {".csv": pd.read_csv, ".xlsx": pd.read_excel}

router = APIRouter(prefix="/Cargue", tags=["Cargue"], dependencies=[Depends(exige_rol(roles.ADMINISTRADOR))])


def _leer_archivo(archivo: UploadFile) -> pd.DataFrame:
    nombre = (archivo.filename or "").lower()
    lector = next((leer for extension, leer in LECTORES.items() if nombre.endswith(extension)), None)
    if lector is None:
        raise HTTPException(status_code=400, detail=f"Formato no soportado. Use: {', '.join(LECTORES)}")
    tope = settings.BE_MAX_ARCHIVO_MB * 1024 * 1024
    contenido = archivo.file.read(tope + 1)
    if len(contenido) > tope:
        raise HTTPException(status_code=413, detail=f"El archivo supera {settings.BE_MAX_ARCHIVO_MB} MB.")
    try:
        return lector(io.BytesIO(contenido))
    except Exception:
        logger.exception("No se pudo leer el archivo del cargue")
        raise HTTPException(status_code=400, detail="No se pudo leer el archivo: verifique que sea un .xlsx o .csv válido.")


@router.post("", response_model=ApiResponse[ResumenCargue])
@limiter.limit(settings.BE_LIMITE_ESCRITURA)
def cargar_datos_de_mercados(request: Request, archivo: UploadFile = File(...), db: Session = Depends(sesion)):
    """Reemplaza todos los datos de mercados por los del archivo."""
    try:
        resumen = service.cargar(db, _leer_archivo(archivo), "ARCHIVO")
    except service.CargueInvalido as e:
        raise HTTPException(status_code=422, detail=str(e))
    logger.info("Cargue %s: %s filas de mercado y %s de marca", resumen.cargue_id, resumen.filas_mercado, resumen.filas_marca)
    return ApiResponse.ok(data=ResumenCargue.model_validate(resumen), message="Datos de mercados cargados.")
