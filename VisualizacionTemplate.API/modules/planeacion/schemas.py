from typing import Annotated, Literal, Optional, Union

from pydantic import BaseModel, Field, model_validator

Variable = Literal["mercado", "participacion", "evacuacion", "cobertura"]
Periodo = Literal["T1", "T2", "T3", "T4", "resto", "ano"]
Mes = Annotated[int, Field(ge=1, le=12)]
Nombre = Annotated[str, Field(min_length=1, max_length=80)]
Cifra = Annotated[float, Field(ge=0, le=1e12)]


class Contexto(BaseModel):
    pais: Nombre
    linea: Nombre
    tipo_venta: Nombre
    ano: Annotated[int, Field(ge=2000, le=2100)]


class _DeEntidad(BaseModel):
    variable: Variable
    entidad: Nombre
    mercado: Optional[Nombre] = Field(None, description="el de la marca; va solo si la entidad es una marca")

    @model_validator(mode="after")
    def mercado_solo_en_las_marcas(self):
        if (self.variable == "mercado") != (self.mercado is None):
            raise ValueError("Una marca se envía con su mercado, y un mercado sin él")
        return self


class FijarCeldas(_DeEntidad):
    tipo: Literal["fijar_celdas"]
    valores: dict[Mes, Optional[Cifra]] = Field(min_length=1, description="null libera la celda")
    justificacion: Optional[Annotated[str, Field(max_length=300)]] = None


class FijarRestriccion(_DeEntidad):
    tipo: Literal["fijar_restriccion"]
    periodo: Periodo
    valor: Cifra
    metodo: Literal["estacionalidad", "forecast", "iguales", "curva"] = "estacionalidad"
    curva: Optional[Annotated[list[Cifra], Field(min_length=12, max_length=12)]] = None

    @model_validator(mode="after")
    def curva_si_el_metodo_la_pide(self):
        if (self.metodo == "curva") != (self.curva is not None):
            raise ValueError("La curva se envía solo con el método «curva»")
        return self


class Foco(BaseModel):
    mercado: Nombre
    marca: Nombre
    cifra: Cifra


class RedistribuirMarcas(BaseModel):
    tipo: Literal["redistribuir_marcas"]
    periodo: Periodo
    focos: list[Foco] = Field(min_length=1, max_length=50)
    total_linea: Cifra
    metodo: Literal["peso_historico", "forecast"] = "peso_historico"

    @model_validator(mode="after")
    def focos_unicos(self):
        if len({(f.mercado, f.marca) for f in self.focos}) != len(self.focos):
            raise ValueError("Cada marca foco se envía una sola vez")
        return self


class CambiarModo(BaseModel):
    tipo: Literal["cambiar_modo"]
    mercado: Nombre
    entidad: Nombre
    deriva: Literal["participacion", "evacuacion"]
    meses: list[Mes] = Field(default_factory=list, max_length=12, description="vacío = todos los meses abiertos")


class RegistrarEvento(BaseModel):
    tipo: Literal["registrar_evento"]
    mercado: Nombre
    entidad: Nombre
    mes: Mes
    nombre: Nombre
    monto: Cifra


Operacion = Annotated[
    Union[FijarCeldas, FijarRestriccion, RedistribuirMarcas, CambiarModo, RegistrarEvento],
    Field(discriminator="tipo"),
]
MAX_OPERACIONES = 2000
Operaciones = Annotated[list[Operacion], Field(max_length=MAX_OPERACIONES)]


class SolicitudCalculo(BaseModel):
    contexto: Contexto
    operaciones: Operaciones = Field(default_factory=list)


class SolicitudSimulacion(SolicitudCalculo):
    propuesta: Annotated[list[Operacion], Field(min_length=1, max_length=MAX_OPERACIONES)]


class SolicitudTablero(SolicitudCalculo):
    vista: Literal["mercado", "competidores", "plan_vs_forecast", "puente_colocacion", "inventario"]
    entidad: Optional[Nombre] = None


class Fila(BaseModel):
    clave: str
    tipo: Literal["mercado", "marca", "linea"]
    entidad: str
    variable: str
    valores: list[Optional[float]]
    estados: list[str]
    totales: dict[str, Optional[float]]


class Alerta(BaseModel):
    marca: str
    mes: int
    dias: float
    minimo: float
    maximo: float


class MarcaDelBloque(BaseModel):
    mercado: str
    marca: str


class Bloque(BaseModel):
    meses: list[str]
    cerrados: list[bool]
    marcas: dict[str, MarcaDelBloque] = Field(
        description="por su nombre en el bloque, el mismo de filas, modos y alertas: lleva el mercado si la marca está en varios")
    modos: dict[str, list[str]]
    filas: list[Fila]
    alertas: list[Alerta]


class SeleccionInicial(BaseModel):
    pais: str
    tipo_venta: str
    linea: str
    mercado: str
    marca: Optional[str]


class MercadoDeLinea(BaseModel):
    pais: str
    linea: str
    nombre: str
    marcas: list[str] = Field(description="solo las de TQ")


class Contextos(BaseModel):
    paises: list[str]
    lineas: list[str]
    tipos_venta: list[str]
    anos: list[int]
    mercados: list[MercadoDeLinea]
    inicial: SeleccionInicial = Field(description="filtros con que abren SO Móvil, la Gráfica y la Tabla")


class Impacto(BaseModel):
    entidad: str
    variable: str
    antes: list[Optional[float]]
    despues: list[Optional[float]]
    total_antes: Optional[float]
    total_despues: Optional[float]


class Simulacion(BaseModel):
    valida: bool
    errores: list[str]
    impactos: list[Impacto]


class Serie(BaseModel):
    nombre: str
    valores: list[Optional[float]]
    tipo: Literal["linea", "barra"] = "linea"
    eje: Literal["izquierdo", "derecho"] = "izquierdo"


class EspecificacionGrafico(BaseModel):
    vista: str
    titulo: str
    tipo: Literal["lineas", "barras", "cascada", "combinado"]
    categorias: list[str]
    series: list[Serie]
    formato: Literal["unidades", "porcentaje", "indice"] = "unidades"
    fuente: str


Escenario = Literal["PPTO", "1RA. REV.", "2DA. REV.", "3RA. REV.", "4TA. REV."]


class PlanDeContexto(BaseModel):
    contexto: Contexto
    operaciones: Operaciones


class PlanGuardado(PlanDeContexto):
    version: Annotated[int, Field(ge=0, description="0 = el plan nunca se ha guardado")]


class SolicitudGuardarPlanes(BaseModel):
    planes: Annotated[list[PlanGuardado], Field(min_length=1, max_length=50)]

    @model_validator(mode="after")
    def contextos_unicos(self):
        contextos = [p.contexto for p in self.planes]
        if len({(c.pais, c.linea, c.tipo_venta, c.ano) for c in contextos}) != len(contextos):
            raise ValueError("Cada plan se envía una sola vez.")
        return self


class SolicitudSoMovil(BaseModel):
    escenario: Escenario = "PPTO"
    pais: Nombre
    tipo_venta: Nombre
    linea: Optional[Nombre] = Field(None, description="null = todas las líneas")
    mercado: Optional[Nombre] = Field(None, description="null = todos los mercados de la línea")
    marca: Optional[Nombre] = Field(None, description="null = total TQ; solo aplica con un mercado y no cambia sus cifras")
    planes: Annotated[list[PlanDeContexto], Field(max_length=50)] = Field(default_factory=list)


class ColumnaSoMovil(BaseModel):
    clave: str
    tipo: Literal["cifra", "cumplimiento", "variacion"]
    titulo: str
    subtitulo: str
    valores: list[Optional[float]] = Field(default_factory=list, description="12 meses; solo en las de tipo cifra")
    comparar_con: Optional[str] = None
    base: Optional[str] = None
    referencia: Optional[str] = None
    editable: bool = False
    historica: bool = False


class SoMovil(BaseModel):
    ano: int
    mes_corte: int
    escenario: Escenario
    revision_visible: int = Field(ge=1, le=4)
    linea_del_mercado: Optional[str] = Field(description="null = sin mercado, o el mercado está en varias líneas y hay que elegir una")
    mercados: list[str]
    marcas: list[str] = Field(description="marcas TQ del mercado elegido; vacío sin mercado")
    editable: bool
    columnas: list[ColumnaSoMovil]
    evacuacion: list[ColumnaSoMovil] = Field(description="las mismas columnas con la evacuación TQ")


class FilaGrafica(BaseModel):
    grupo: Literal["real", "ppto", "escenario", "normalizada", "tq", "competidor", "resto", "total_tq",
                   "obj_ppto", "obj_escenario", "forecast", "obj_forecast"]
    nombre: str
    anual: list[Optional[float]] = Field(description="un valor por año de `anos`: promedio mensual o participación del año")
    mensual: list[Optional[float]] = Field(description="un valor por mes de `periodos`")
    editable: bool


class Grafica(BaseModel):
    ano: int
    mes_corte: int
    escenario: Escenario
    linea_del_mercado: Optional[str] = Field(description="null = sin mercado, o el mercado está en varias líneas y hay que elegir una")
    mercados: list[str]
    marcas: list[str]
    anos: list[int]
    periodos: list[str]
    filas: list[FilaGrafica]
    forecast: list[FilaGrafica] = Field(description="mercado y participación del forecast sin lo digitado; se ven a pedido")
    tendencia_corta: list[Optional[float]]
    tendencia_larga: list[Optional[float]]
    tendencia_anual: list[Optional[float]]
    total_ano: Optional[float] = Field(description="mercado estimado del año en curso: real más el escenario en los meses abiertos")


Semaforo = Literal["verde", "amarillo", "rojo"]
Veredicto = Literal["viable", "con_reservas", "poco_viable"]
VariableEvaluada = Literal["mercado", "evacuacion", "participacion"]


class SolicitudViabilidad(SolicitudSoMovil):
    participacion: Optional[Annotated[float, Field(ge=0, le=1)]] = Field(None, description="supuesto de la marca en cada mes; no entra al plan")


class Viabilidad(BaseModel):
    semaforo: Semaforo
    propuesta: float
    techo: float
    maximo_historico: float
    ganancia_competidores: float


class Dato(BaseModel):
    nombre: str
    valor: Optional[float]


class Medida(BaseModel):
    variable: VariableEvaluada
    nombre: str
    valor: Optional[float]
    minimo: Optional[float] = None
    maximo: Optional[float] = None
    promedio: Optional[float] = Field(None, description="ritmos: promedio de 5 años sin atípicos")
    diferencia: Optional[float] = Field(None, description="valor − promedio")
    semaforo: Optional[Semaforo] = Field(None, description="null = no hay historia suficiente")
    datos: list[Dato] = Field(description="lo que se tomó para el rango")


class Componente(BaseModel):
    clave: Literal["ritmos", "crecimiento", "mensualizacion", "escenarios", "techo"]
    titulo: str
    semaforo: Optional[Semaforo]
    lectura: str
    margen: float = Field(description="cuánto se puede salir del rango antes de pasar de amarillo a rojo")
    medidas: list[Medida]


class BrechaForecast(BaseModel):
    variable: Literal["mercado", "participacion", "evacuacion", "cobertura", "colocacion"]
    diferencia: Optional[float]
    porcentaje: Optional[float]


class ContraTendencia(BaseModel):
    corto_plazo: Optional[float]
    largo_plazo: Optional[float]


class EvaluacionViabilidad(BaseModel):
    ano: int
    mes_corte: int
    linea_del_mercado: Optional[str] = Field(description="null = sin mercado, o el mercado está en varias líneas y hay que elegir una")
    mercados: list[str]
    marcas: list[str]
    veredicto: Optional[Veredicto] = None
    conclusion: str
    componentes: list[Componente] = Field(default_factory=list)
    forecast: list[BrechaForecast] = Field(default_factory=list, description="plan contra forecast en el año")
    forecast_mensual: list[Optional[float]] = Field(default_factory=list, description="mercado: plan ÷ forecast − 1 de cada mes")
    tendencias: Optional[ContraTendencia] = Field(None, description="mercado del año: plan ÷ tendencia − 1")
    techo: Optional[Viabilidad] = Field(None, exclude=True)
