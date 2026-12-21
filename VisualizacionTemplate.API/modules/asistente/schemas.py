from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field

from modules.planeacion.schemas import Escenario, EspecificacionGrafico, Nombre, Operacion, SolicitudCalculo, Simulacion


class SolicitudMensaje(SolicitudCalculo):
    mensaje: Annotated[str, Field(min_length=1, max_length=500)]
    mercado: Optional[Nombre] = None
    escenario: Optional[Escenario] = None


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


Agente = Literal["marcas_foco", "eventos", "viabilidad", "participacion", "cobertura", "forecast", "mercado", "cifras", "ayuda"]


class RespuestaAsistente(BaseModel):
    texto: str
    agente: Optional[Agente] = None
    propuesta: Optional[Propuesta] = None
    viabilidad: Optional[Viabilidad] = None
    graficos: list[EspecificacionGrafico] = Field(default_factory=list)
