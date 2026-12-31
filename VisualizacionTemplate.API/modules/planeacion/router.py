from typing import Annotated

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import exige_rol
from core.database import get_db
from core.response import ApiResponse
from modules.configuracion.dependencias import datos_de_planeacion
from modules.planeacion import schemas as s
from modules.planeacion import service, viabilidad


router = APIRouter(
    prefix="/Planeacion", tags=["Planeacion"],
    dependencies=[Depends(exige_rol(roles.PLANNER))],
)


Datos = Annotated[pd.DataFrame, Depends(datos_de_planeacion)]


def _ejecutar(funcion, *args):
    try:
        return funcion(*args)
    except service.ContextoInvalido as e:
        raise HTTPException(status_code=400, detail=str(e))
    except service.ContradiccionError as e:
        raise HTTPException(status_code=422, detail=" ".join(e.errores))


@router.get("/contextos", response_model=ApiResponse[s.Contextos])
def contextos(datos: Datos):
    return ApiResponse.ok(data=service.contextos(datos))


@router.post("/calcular", response_model=ApiResponse[s.Bloque])
def calcular(solicitud: s.SolicitudCalculo, datos: Datos):
    base, resultado = _ejecutar(service.calcular, datos, solicitud.contexto, solicitud.operaciones)
    return ApiResponse.ok(data=service.armar_bloque(base, resultado), message="Plan recalculado.")


@router.post("/simular", response_model=ApiResponse[s.Simulacion])
def simular(solicitud: s.SolicitudSimulacion, datos: Datos):
    simulacion = _ejecutar(service.simular, datos, solicitud.contexto, solicitud.operaciones, solicitud.propuesta)
    return ApiResponse.ok(data=simulacion, message="Propuesta simulada.")


@router.post("/tablero", response_model=ApiResponse[s.EspecificacionGrafico])
def tablero(solicitud: s.SolicitudTablero, datos: Datos):
    grafico = _ejecutar(service.tablero, datos, solicitud.contexto, solicitud.operaciones, solicitud.vista, solicitud.entidad)
    return ApiResponse.ok(data=grafico)


@router.post("/so-movil", response_model=ApiResponse[s.SoMovil])
def so_movil(solicitud: s.SolicitudSoMovil, datos: Datos):
    return ApiResponse.ok(data=_ejecutar(service.so_movil, datos, solicitud))


@router.post("/grafica", response_model=ApiResponse[s.Grafica])
def grafica(solicitud: s.SolicitudSoMovil, datos: Datos):
    return ApiResponse.ok(data=_ejecutar(service.grafica, datos, solicitud))


@router.post("/viabilidad", response_model=ApiResponse[s.EvaluacionViabilidad])
def evaluar_viabilidad(solicitud: s.SolicitudViabilidad, datos: Datos):
    return ApiResponse.ok(data=_ejecutar(viabilidad.evaluar, datos, solicitud))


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
        guardados = _ejecutar(service.guardar_planes, db, solicitud.planes)
    except service.PlanDesactualizado as e:
        raise HTTPException(status_code=409, detail=str(e))
    return ApiResponse.ok(data=guardados, message="Planes guardados.")
