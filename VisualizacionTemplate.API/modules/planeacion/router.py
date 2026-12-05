from fastapi import APIRouter, Depends, HTTPException

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.response import ApiResponse
from modules.parquet_upload.router import solo_en_mock
from modules.planeacion import schemas as s
from modules.planeacion import service


router = APIRouter(
    prefix="/Planeacion", tags=["Planeacion"],
    dependencies=[Depends(solo_en_mock), Depends(exige_rol(roles.PLANNER))],
)


def _datos():
    try:
        return service.leer_base(settings.BE_PARQUET_DIR)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))


def _ejecutar(funcion, *args):
    try:
        return funcion(_datos(), *args)
    except service.ContextoInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except service.ContradiccionError as e:
        raise HTTPException(status_code=422, detail=" ".join(e.errores))


@router.get("/contextos", response_model=ApiResponse[s.Contextos])
def contextos():
    return ApiResponse.ok(data=service.contextos(_datos()))


@router.post("/calcular", response_model=ApiResponse[s.Bloque])
def calcular(solicitud: s.SolicitudCalculo):
    base, resultado = _ejecutar(service.calcular, solicitud.contexto, solicitud.operaciones)
    return ApiResponse.ok(data=service.armar_bloque(base, resultado), message="Plan recalculado.")


@router.post("/simular", response_model=ApiResponse[s.Simulacion])
def simular(solicitud: s.SolicitudSimulacion):
    simulacion = _ejecutar(service.simular, solicitud.contexto, solicitud.operaciones, solicitud.propuesta)
    return ApiResponse.ok(data=simulacion, message="Propuesta simulada.")


@router.post("/tablero", response_model=ApiResponse[s.EspecificacionGrafico])
def tablero(solicitud: s.SolicitudTablero):
    grafico = _ejecutar(service.tablero, solicitud.contexto, solicitud.operaciones, solicitud.vista, solicitud.entidad)
    return ApiResponse.ok(data=grafico)


@router.post("/so-movil", response_model=ApiResponse[s.SoMovil])
def so_movil(solicitud: s.SolicitudSoMovil):
    return ApiResponse.ok(data=_ejecutar(service.so_movil, solicitud))
