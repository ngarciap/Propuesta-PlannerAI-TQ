import json
from typing import Annotated, Any, Literal, Optional
from uuid import UUID

from pydantic import BaseModel, Field, field_validator, model_validator

from modules.planeacion.schemas import Contexto, Escenario, EspecificacionGrafico, Nombre, Operacion, PlanDeContexto, SolicitudCalculo, Simulacion, Veredicto, Viabilidad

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
    pregunta: Optional[Agente] = Field(None, description="agente que quedó esperando un dato del Planner")


class SeleccionVisible(BaseModel):
    pais: Nombre
    tipo_venta: Nombre
    linea: Optional[Nombre] = None
    mercado: Optional[Nombre] = None
    marca: Optional[Nombre] = None


class OrigenVoz(BaseModel):
    pantalla: Annotated[str, Field(max_length=200, description="ruta que ve el Planner")]
    seleccion: Optional[SeleccionVisible] = Field(None, description="filtros vigentes; null = aún no se abre una pantalla con filtros")


class Encargo(BaseModel):
    agente: Literal["analista", "planificador"]
    parte: Annotated[str, Field(min_length=1, max_length=500, description="trozo literal del mensaje que le toca al agente")]
    continua: bool = Field(False, description="el trozo necesita el turno anterior para entenderse")


Encargos = Annotated[list[Encargo], Field(max_length=10)]


class SolicitudMensaje(SolicitudCalculo):
    contexto: Optional[Contexto] = Field(None, description="solo por voz puede faltar: sin un plan abierto se navega, no se planea")
    mensaje: Mensaje
    voz: Optional[OrigenVoz] = Field(None, description="viene de «Hablar»: es lo único que permite navegar")
    encargos: Encargos = Field(default_factory=list, description="lo que quedó pendiente al navegar: va directo a sus agentes, sin el Orquestador")
    mercado: Optional[Nombre] = None
    marca: Optional[Nombre] = Field(None, description="marca filtrada en la pantalla")
    escenario: Optional[Escenario] = None
    planes: Annotated[list[PlanDeContexto], Field(max_length=50, description="planes del año en curso que se ven en pantalla")] = Field(default_factory=list)
    historial: Annotated[list[TurnoAnterior], Field(max_length=6, description="últimos mensajes del Planner y qué hizo el asistente, sin resultados")] = Field(default_factory=list)

    @model_validator(mode="after")
    def contexto_salvo_por_voz(self):
        if self.contexto is None and self.voz is None:
            raise ValueError("Falta el plan sobre el que se trabaja")
        if self.contexto is None and self.encargos:
            raise ValueError("Falta el plan en el que se hace lo pendiente")
        if any(e.parte not in self.mensaje for e in self.encargos):
            raise ValueError("Lo pendiente debe ser parte del mensaje")
        return self


class Propuesta(BaseModel):
    titulo: str
    razonamiento: str
    operaciones: list[Operacion]
    simulacion: Simulacion


class Navegacion(BaseModel):
    pantalla: Optional[str] = Field(None, description="ruta a abrir; null = se queda en la que está")
    filtros: dict[Literal["pais", "linea", "mercado", "marca", "tipo_venta", "escenario", "ano"], str | int | None] = Field(
        default_factory=dict, description="solo los que cambian; null = quitar el filtro")
    forecast: Optional[bool] = Field(None, description="mostrar u ocultar el forecast en la Gráfica; null = como está")
    dashboard: Optional[Literal["mercado", "competidores", "plan_vs_forecast", "puente_colocacion", "inventario", "cuadricula"]] = Field(
        None, description="vista de los dashboards de la Tabla; cuadricula = volver a la cuadrícula")
    entidad: Optional[str] = Field(None, description="marca o mercado del dashboard, si se ve con los filtros vigentes")


class RespuestaAsistente(BaseModel):
    texto: str
    acciones: list[Accion] = Field(default_factory=list)
    propuesta: Optional[Propuesta] = None
    viabilidad: Optional[Viabilidad] = None
    veredicto: Optional[Veredicto] = None
    evaluacion: Optional[Navegacion] = Field(None, description="a dónde ir para ver la evaluación completa; se ofrece, no se abre sola")
    graficos: list[EspecificacionGrafico] = Field(default_factory=list)
    pregunta: Optional[Agente] = Field(None, description="agente que preguntó un dato que falta; vuelve en el historial")
    navegacion: Optional[Navegacion] = None
    pendiente: Encargos = Field(default_factory=list, description="resto de la orden: se envía de nuevo en encargos cuando cargue el plan de la navegación")


MAX_CONTENIDO = 2_000_000


class MensajeDeConversacion(BaseModel):
    autor: Literal["planner", "asistente"]
    texto: str
    respuesta: Optional[RespuestaAsistente] = None
    propuestaId: Optional[int] = None


class PropuestaDeConversacion(BaseModel):
    id: int
    contexto: Contexto
    propuesta: Propuesta
    estado: Literal["pendiente", "invalida", "aplicada", "rechazada", "revertida"]
    version: Annotated[int, Field(ge=-1, description="operaciones del plan al simularla; -1 = se cargó de la base y hay que simularla de nuevo")]
    compacta: bool = False


class ContenidoConversacion(BaseModel):
    mensajes: Annotated[list[MensajeDeConversacion], Field(min_length=1, max_length=200)]
    propuestas: Annotated[list[PropuestaDeConversacion], Field(max_length=200)] = Field(default_factory=list)

    @model_validator(mode="after")
    def contenido_acotado(self):
        if len(self.model_dump_json()) > MAX_CONTENIDO:
            raise ValueError("La conversación es demasiado larga para guardarla.")
        return self


class SolicitudGuardarConversacion(ContenidoConversacion):
    titulo: Annotated[str, Field(min_length=1, max_length=80)]


class ConversacionGuardada(SolicitudGuardarConversacion):
    id: UUID
