import json
from typing import Annotated, Any, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from modules.planeacion.schemas import Escenario, EspecificacionGrafico, Nombre, Operacion, PlanDeContexto, SolicitudCalculo, Simulacion

Agente = Literal["orquestador", "analista", "planificador"]
MAX_PARAMETROS = 10_000
MAX_ACCIONES = 100


class Accion(BaseModel):
    agente: Agente
    herramienta: Annotated[str, Field(max_length=60)]
    parametros: dict[str, Any] = Field(default_factory=dict)

    @field_validator("parametros")
    @classmethod
    def parametros_acotados(cls, valor: dict[str, Any]) -> dict[str, Any]:
        if len(json.dumps(valor, ensure_ascii=False)) > MAX_PARAMETROS:
            raise ValueError("Los parámetros de una acción son demasiado largos.")
        return valor


Mensaje = Annotated[str, Field(min_length=1, max_length=500)]


class TurnoAnterior(BaseModel):
    mensaje: Mensaje
    acciones: Annotated[list[Accion], Field(max_length=MAX_ACCIONES)] = Field(default_factory=list)


class SolicitudMensaje(SolicitudCalculo):
    mensaje: Mensaje
    mercado: Optional[Nombre] = None
    escenario: Optional[Escenario] = None
    planes: Annotated[list[PlanDeContexto], Field(max_length=50, description="planes del año en curso que se ven en pantalla")] = Field(default_factory=list)
    historial: Annotated[list[TurnoAnterior], Field(max_length=6, description="últimos mensajes del Planner y qué hizo el asistente, sin resultados")] = Field(default_factory=list)


class Propuesta(BaseModel):
    titulo: str
    razonamiento: str
    operaciones: list[Operacion]
    simulacion: Simulacion


class Viabilidad(BaseModel):
    semaforo: Literal["verde", "amarillo", "rojo"]
    propuesta: float
    techo: float
    maximo_historico: float
    ganancia_competidores: float


class RespuestaAsistente(BaseModel):
    texto: str
    acciones: list[Accion] = Field(default_factory=list)
    propuesta: Optional[Propuesta] = None
    viabilidad: Optional[Viabilidad] = None
    graficos: list[EspecificacionGrafico] = Field(default_factory=list)
