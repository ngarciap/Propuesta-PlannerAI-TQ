from typing import Annotated, Literal, Optional

from pydantic import BaseModel, Field

from modules.planeacion.schemas import Escenario, EspecificacionGrafico, Nombre, Operacion, PlanDeContexto, SolicitudCalculo, Simulacion


Tema = Literal["copiar_forecast"]


class SolicitudMensaje(SolicitudCalculo):
    mensaje: Annotated[str, Field(min_length=1, max_length=500)]
    mercado: Optional[Nombre] = None
    escenario: Optional[Escenario] = None
    tema: Optional[Tema] = Field(None, description="el tema de la última respuesta, que este mensaje puede continuar")
    planes: Annotated[list[PlanDeContexto], Field(max_length=50, description="planes del año en curso que se ven en pantalla")] = Field(default_factory=list)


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


Agente = Literal["marcas_foco", "eventos", "viabilidad", "participacion", "cobertura", "forecast", "mercado", "cifras", "copiar_forecast", "ayuda"]


class RespuestaAsistente(BaseModel):
    texto: str
    agente: Optional[Agente] = None
    tema: Optional[Tema] = Field(None, description="sigue abierto: el panel lo devuelve con el siguiente mensaje")
    propuesta: Optional[Propuesta] = None
    viabilidad: Optional[Viabilidad] = None
    graficos: list[EspecificacionGrafico] = Field(default_factory=list)
