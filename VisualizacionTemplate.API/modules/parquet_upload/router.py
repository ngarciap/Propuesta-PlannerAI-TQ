import logging

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile

from auth import roles
from auth.jwt_bearer import exige_rol, get_current_user
from core.config import settings
from core.limites import limiter
from core.response import ApiResponse
from modules.parquet_upload.schemas import UploadResponse, RawDataResponse
from modules.parquet_upload.service import ParquetUploadService

logger = logging.getLogger(__name__)

FORMATOS_PERMITIDOS = (".xlsx", ".csv")

def solo_en_mock() -> None:
    if settings.BE_USE_MOCK != "BACK_MOCK":
        raise HTTPException(status_code=404, detail="La carga de bases planas solo existe en FASE MOCK (BE_USE_MOCK=BACK_MOCK).")


router = APIRouter(prefix="/ParquetUpload", tags=["ParquetUpload"], dependencies=[Depends(solo_en_mock)])


@router.post("/cargar-base", response_model=ApiResponse[UploadResponse])
@limiter.limit(settings.BE_LIMITE_ESCRITURA)
async def cargar_base_plana(
    request: Request,
    archivo: UploadFile = File(...),
    current_user: dict = Depends(exige_rol(roles.ADMINISTRADOR)),
):
    """
    Recibe un archivo Excel (.xlsx) o CSV, lo convierte a Parquet y lo guarda en `{BE_PARQUET_DIR}/data/base_plana.parquet`,
    reemplazando el anterior. Después, GET /datos-crudos devuelve sus filas.
    """
    nombre = archivo.filename or ""
    if not any(nombre.lower().endswith(ext) for ext in FORMATOS_PERMITIDOS):
        raise HTTPException(
            status_code=400,
            detail=f"Formato no soportado. Use: {', '.join(FORMATOS_PERMITIDOS)}"
        )

    tope = settings.BE_MAX_ARCHIVO_MB * 1024 * 1024
    demasiado_grande = HTTPException(status_code=413, detail=f"El archivo supera {settings.BE_MAX_ARCHIVO_MB} MB.")
    if archivo.size is not None and archivo.size > tope:
        raise demasiado_grande
    contenido = await archivo.read(tope + 1)
    if len(contenido) > tope:
        raise demasiado_grande
    try:
        resultado = ParquetUploadService.guardar_parquet(
            contenido=contenido,
            nombre_archivo=nombre,
            parquet_dir=settings.BE_PARQUET_DIR,
        )
    except Exception:
        logger.exception("Error al procesar el archivo '%s'", nombre)
        raise HTTPException(status_code=400, detail="No se pudo leer el archivo: verifique que sea un .xlsx o .csv válido.")

    return ApiResponse.ok(
        data=UploadResponse(**resultado),
        message=f"Base cargada: {resultado['filas']} filas, {len(resultado['columnas'])} columnas."
    )


@router.get("/datos-crudos", response_model=ApiResponse[RawDataResponse])
def obtener_datos_crudos(
    current_user: dict = Depends(get_current_user),
):
    """
    Devuelve las filas de la base plana cargada, para que el frontend calcule los KPIs en FASE MOCK.
    """
    try:
        resultado = ParquetUploadService.leer_parquet(
            parquet_dir=settings.BE_PARQUET_DIR,
        )
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception:
        logger.exception("Error al leer el Parquet")
        raise HTTPException(status_code=500, detail="Error al leer la base plana")

    return ApiResponse.ok(
        data=RawDataResponse(**resultado),
        message="Datos crudos cargados."
    )
