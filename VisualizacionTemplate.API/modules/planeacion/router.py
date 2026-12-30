from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.config import settings
from core.database import get_db
from core.response import ApiResponse
from modules.configuracion.service import leer_base
from modules.parquet_upload.router import solo_en_mock
from modules.planeacion import schemas as s
from modules.planeacion import service, viabilidad


router = APIRouter(
    prefix="/Planeacion", tags=["Planeacion"],
    dependencies=[Depends(solo_en_mock), Depends(exige_rol(roles.PLANNER))],
)


def _datos(db: Session | None):
    try:
        return leer_base(settings.BE_PARQUET_DIR, db)
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))


def _ejecutar(db: Session | None, funcion, *args):
    try:
        return funcion(_datos(db), *args)
    except service.ContextoInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except service.ContradiccionError as e:
        raise HTTPException(status_code=422, detail=" ".join(e.errores))


@router.get("/contextos", response_model=ApiResponse[s.Contextos])
def contextos(db: Session | None = Depends(get_db)):
    return ApiResponse.ok(data=service.contextos(_datos(db)))


@router.post("/calcular", response_model=ApiResponse[s.Bloque])
def calcular(solicitud: s.SolicitudCalculo, db: Session | None = Depends(get_db)):
    base, resultado = _ejecutar(db, service.calcular, solicitud.contexto, solicitud.operaciones)
    return ApiResponse.ok(data=service.armar_bloque(base, resultado), message="Plan recalculado.")


@router.post("/simular", response_model=ApiResponse[s.Simulacion])
def simular(solicitud: s.SolicitudSimulacion, db: Session | None = Depends(get_db)):
    simulacion = _ejecutar(db, service.simular, solicitud.contexto, solicitud.operaciones, solicitud.propuesta)
    return ApiResponse.ok(data=simulacion, message="Propuesta simulada.")


@router.post("/tablero", response_model=ApiResponse[s.EspecificacionGrafico])
def tablero(solicitud: s.SolicitudTablero, db: Session | None = Depends(get_db)):
    grafico = _ejecutar(db, service.tablero, solicitud.contexto, solicitud.operaciones, solicitud.vista, solicitud.entidad)
    return ApiResponse.ok(data=grafico)


@router.post("/so-movil", response_model=ApiResponse[s.SoMovil])
def so_movil(solicitud: s.SolicitudSoMovil, db: Session | None = Depends(get_db)):
    return ApiResponse.ok(data=_ejecutar(db, service.so_movil, solicitud))


@router.post("/grafica", response_model=ApiResponse[s.Grafica])
def grafica(solicitud: s.SolicitudSoMovil, db: Session | None = Depends(get_db)):
    return ApiResponse.ok(data=_ejecutar(db, service.grafica, solicitud))


@router.post("/viabilidad", response_model=ApiResponse[s.EvaluacionViabilidad])
def evaluar_viabilidad(solicitud: s.SolicitudViabilidad, db: Session | None = Depends(get_db)):
    return ApiResponse.ok(data=_ejecutar(db, viabilidad.evaluar, solicitud))


def _sesion(db: Session | None = Depends(get_db)) -> Session:
    if db is None:
        raise HTTPException(status_code=503, detail="El guardado de planes no está disponible en este ambiente.")
    return db


@router.get("/planes", response_model=ApiResponse[list[s.PlanGuardado]])
def planes(db: Session = Depends(_sesion)):
    return ApiResponse.ok(data=service.planes_guardados(db))


@router.put("/planes", response_model=ApiResponse[list[s.PlanGuardado]])
def guardar_planes(solicitud: s.SolicitudGuardarPlanes, db: Session = Depends(_sesion)):
    try:
        guardados = service.guardar_planes(db, solicitud.planes)
    except service.PlanDesactualizado as e:
        raise HTTPException(status_code=409, detail=str(e))
    return ApiResponse.ok(data=guardados, message="Planes guardados.")
