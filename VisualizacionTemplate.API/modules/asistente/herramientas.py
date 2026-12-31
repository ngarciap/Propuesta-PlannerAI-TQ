import re
import unicodedata
from dataclasses import dataclass, field, replace
from typing import Annotated, Any, Callable, Literal, Optional
from urllib.parse import urlencode

import numpy as np
import pandas as pd
from pydantic import BaseModel, ConfigDict, Field

from modules.asistente import schemas as a
from modules.planeacion import schemas as s
from modules.planeacion import service as plan
from modules.planeacion.viabilidad import MESES, evaluar, pct, puntos, texto_viabilidad, viabilidad

VIABILIDAD = "/viabilidad"
VARIABLES = {"mercado": "mercado", "participacion": "participación", "evacuacion": "evacuación", "cobertura": "cobertura"}
PERIODOS = {"T1": "trimestre 1", "T2": "trimestre 2", "T3": "trimestre 3", "T4": "trimestre 4", "ano": "total año", "resto": "resto del año"}
DICE_TODO = {"todas", "todo", "todos"}
FALTA_VARIABLE = "¿Qué variable: mercado, participación (SOM), evacuación, cobertura o todas?"
AYUDA = (
    "Puedo ayudarle con: «¿cómo está el mercado y la competencia?», «¿por qué el forecast da eso?», «¿es viable el SOM de Marca A?», "
    "«pon el mercado en 40.000 en marzo», «crezca el año 8 %», «copia el forecast», "
    "«marcas foco: Marca A en 60.000, total línea 150.000, el resto por peso histórico» y «llenado de piscina de Marca B en marzo por 5.000»."
)


class Aviso(Exception):
    pass


class Pregunta(Aviso):
    pass


@dataclass(frozen=True)
class Turno:
    df: pd.DataFrame
    contexto: s.Contexto
    operaciones: list[s.Operacion]
    base: plan.Base
    actual: plan.Resultado
    mercado_visible: str | None = None
    escenario: str | None = None
    planes: tuple[s.PlanDeContexto, ...] = ()
    mensaje: str = ""
    dicho: str = ""
    marca_visible: str | None = None

    @property
    def mercados(self) -> list[str]:
        return [self.mercado_visible] if self.mercado_visible else self.base.mercados

    def marcas(self, mercados: list[str]) -> list[str]:
        return list(dict.fromkeys(m.marca for m in self.base.marcas if m.mercado in mercados))


@dataclass(frozen=True)
class Resultado:
    texto: str
    titulo: str = ""
    operaciones: list[s.Operacion] = field(default_factory=list)
    viabilidad: s.Viabilidad | None = None
    veredicto: s.Veredicto | None = None
    evaluacion: a.Navegacion | None = None
    navegacion: a.Navegacion | None = None
    pedido: "PedidoViabilidad | None" = None
    graficos: list[s.EspecificacionGrafico] = field(default_factory=list)
    evaluada: tuple[plan.Marca, float] | None = None


def cifra(valor: float) -> str:
    return f"{valor:,.0f}".replace(",", ".")


def _formato(variable: str, valor: float) -> str:
    return pct(valor) if variable == "participacion" else f"{valor:.2f}".replace(".", ",") if variable == "cobertura" else cifra(valor)


class Parametros(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ConFiltros(Parametros):
    ano: Optional[int] = Field(None, description="Solo si el mensaje nombra un año")
    pais: Optional[str] = Field(None, description="Solo si el mensaje nombra un país")
    linea: Optional[str] = Field(None, description="Solo si el mensaje nombra una línea")
    tipo_venta: Optional[str] = Field(None, description="Solo si el mensaje nombra un tipo de venta")


Mercado = Annotated[Optional[str], Field(description="Solo si el mensaje o la conversación lo nombra; si no, omítelo")]
Marca = Annotated[Optional[str], Field(description="Solo si el mensaje o la conversación la nombra; si no, omítela")]


class PeriodoPedido(Parametros):
    alcance: Literal["trimestre", "ano"]
    trimestre: Optional[Annotated[int, Field(ge=1, le=4)]] = Field(None, description="Con alcance trimestre")
    total: Optional[s.Cifra] = Field(None, description="Total del período; en participación y cobertura, el valor del período")
    crecimiento_pct: Optional[float] = Field(None, description="Crecimiento en % frente al mismo período del año anterior")


class PedidoFijarCeldas(ConFiltros):
    variable: s.Variable
    mercado: Mercado = None
    marca: Marca = None
    cada_mes: Optional[s.Cifra] = Field(None, description="La misma cifra en cada mes abierto: «todos los meses en X», «cada mes en X»")
    valores: dict[s.Mes, s.Cifra] = Field(default_factory=dict, description="Número del mes (1 a 12) → cifra")
    periodos: list[PeriodoPedido] = Field(default_factory=list, max_length=5, description="Total o crecimiento de un trimestre o del año, uno por elemento")


class PedidoCopiarForecast(ConFiltros):
    variables: list[s.Variable] = Field(
        default_factory=list, description="Las que nombra el mensaje; vacío si no nombra ninguna. «El forecast del mercado», sin decir cuál, "
                                          "nombra la variable mercado; «de Antigripales» o «de Marca C» no nombra ninguna")
    todas: bool = Field(False, description="true solo si el mensaje dice «todas» o «todo»")
    mercado: Mercado = None
    marca: Marca = None
    meses: list[s.Mes] = Field(default_factory=list, description="Solo si el mensaje limita los meses; vacío = todos los abiertos")


class PedidoFijarRestriccion(ConFiltros):
    variable: s.Variable
    mercado: Mercado = None
    marca: Marca = None
    periodo: s.Periodo
    valor: Optional[s.Cifra] = Field(None, description="Meta del período; omítelo solo con cobertura_historica")
    cobertura_historica: bool = Field(False, description="true para volver a la cobertura histórica; solo con variable cobertura")
    metodo: Literal["estacionalidad", "forecast", "iguales"] = "estacionalidad"


class MarcaFoco(Parametros):
    mercado: Mercado = None
    marca: str
    cifra: s.Cifra


class PedidoRedistribuir(ConFiltros):
    focos: list[MarcaFoco] = Field(min_length=1, max_length=50)
    total_linea: s.Cifra
    metodo: Literal["peso_historico", "forecast"] = "peso_historico"
    periodo: s.Periodo = "ano"


class PedidoCambiarModo(ConFiltros):
    mercado: Mercado = None
    marca: Marca = None
    deriva: Literal["participacion", "evacuacion"] = Field(description="La variable que se calcula a partir de la otra")
    meses: list[s.Mes] = Field(default_factory=list, description="vacío = todos los meses abiertos")


class PedidoEvento(ConFiltros):
    mercado: Mercado = None
    marca: Marca = None
    mes: s.Mes
    nombre: s.Nombre = "Llenado de piscina"
    monto: s.Cifra


class PedidoMarca(ConFiltros):
    mercado: Mercado = None
    marca: Marca = None


class PedidoViabilidad(PedidoMarca):
    participacion_pct: Optional[Annotated[float, Field(ge=0, le=100)]] = Field(None, description="Solo si el mensaje dice una participación: 18 es 18 %. Omítela para evaluar el plan")


class PedidoDato(Parametros):
    falta: Literal["variable", "periodo_o_cifra", "marcas_foco", "evento", "no_disponible"] = Field(
        description="no_disponible: ninguna herramienta hace lo que pide; nunca por nombrar otro país, año, línea, mercado o marca")


def _validar_filtros(t: Turno, pedido: Parametros) -> None:
    if not isinstance(pedido, ConFiltros):
        return
    for campo, etiqueta in (("ano", "año"), ("pais", "país"), ("linea", "línea"), ("tipo_venta", "tipo de venta")):
        valor, vista = getattr(pedido, campo), getattr(t.contexto, campo)
        es_del_plan = str(valor).casefold() in {x.casefold() for x in (*t.base.mercados, *t.marcas(t.base.mercados))}
        if valor is not None and str(valor).casefold() != str(vista).casefold() and not es_del_plan:
            raise Aviso(f"Esa instrucción es de otro filtro ({etiqueta} {valor}) y la pantalla muestra {etiqueta} {vista}. "
                        "Cambie el filtro y repita la instrucción.")


def palabras(texto: str) -> list[str]:
    sin_tildes = "".join(c for c in unicodedata.normalize("NFKD", texto.casefold()) if not unicodedata.combining(c))
    return re.findall(r"\w+", sin_tildes)


def _si_la_nombro(t: Turno, pedida: str | None, permitidas: list[str]) -> str | None:
    """El modelo tiende a completar la entidad con una de la pantalla: solo vale si el Planner la escribió."""
    propia = next((p for p in permitidas if palabras(p) == palabras(pedida or "")), None)
    if propia is None:
        return pedida
    dicho = palabras(t.dicho)
    distintivas = [p for p in palabras(propia) if len(p) > 3 and all(p not in palabras(o) for o in permitidas if o != propia)]
    completa = f" {' '.join(palabras(propia))} " in f" {' '.join(dicho)} "
    return propia if completa or any(p in dicho for p in distintivas) else None


def _elegir(t: Turno, pedida: str | None, permitidas: list[str], pregunta: str) -> str:
    pedida = _si_la_nombro(t, pedida, permitidas)
    if pedida is None:
        if len(permitidas) == 1:
            return permitidas[0]
        raise Pregunta(f"{pregunta} Opciones: {' o '.join(permitidas)}.")
    encontrada = next((p for p in permitidas if p.casefold() == pedida.casefold()), None)
    if encontrada is None:
        raise Aviso(f"Solo puedo trabajar con {' o '.join(permitidas)} en el plan que se ve; para otro, cámbielo en el filtro.")
    return encontrada


def _mercado(t: Turno, pedido: str | None) -> str:
    return _elegir(t, pedido, t.mercados, "¿En qué mercado?")


def _con_su_mercado(t: Turno, marca: str, mercados: list[str]) -> plan.Marca:
    suyos = [m.mercado for m in t.base.marcas if m.marca == marca and m.mercado in mercados]
    return plan.Marca(_elegir(t, None, suyos, f"{marca} está en varios mercados. ¿En cuál?"), marca)


def _marca(t: Turno, pedida: str | None, mercado: str | None) -> plan.Marca:
    mercado = _si_la_nombro(t, mercado, t.mercados)
    mercados = [_mercado(t, mercado)] if mercado else t.mercados
    return _con_su_mercado(t, _elegir(t, pedida, t.marcas(mercados), "¿De qué marca?"), mercados)


def _entidad(t: Turno, pedido: PedidoFijarCeldas | PedidoFijarRestriccion) -> str | plan.Marca:
    return _mercado(t, pedido.mercado) if pedido.variable == "mercado" else _marca(t, pedido.marca, pedido.mercado)


def _campos(entidad: str | plan.Marca) -> dict[str, str]:
    return {"mercado": entidad.mercado, "entidad": entidad.marca} if isinstance(entidad, plan.Marca) else {"entidad": entidad}


def _nombre(t: Turno, entidad: str | plan.Marca) -> str:
    return t.base.nombres[t.base.marcas.index(entidad)] if isinstance(entidad, plan.Marca) else entidad


def _total_en_pantalla(t: Turno, variable: str, entidad: str | plan.Marca, en_periodo: np.ndarray) -> float:
    if t.escenario is None:
        raise Aviso("El crecimiento solo se puede pedir desde SO Móvil.")
    del_mercado = variable == "mercado"
    informe = plan.so_movil(t.df, s.SolicitudSoMovil(
        escenario=t.escenario, pais=t.contexto.pais, tipo_venta=t.contexto.tipo_venta, linea=t.contexto.linea,
        mercado=entidad if del_mercado else entidad.mercado, marca=None if del_mercado else entidad.marca,
        planes=list(t.planes),
    ))
    if informe.ano + 1 != t.contexto.ano:
        raise Aviso(f"El crecimiento se calcula sobre el año siguiente al año en curso ({informe.ano}); la pantalla está en {t.contexto.ano}.")
    columna = next(c for c in (informe.columnas if del_mercado else informe.evacuacion) if c.clave == "nueva_0").valores
    previo = sum(v for m, v in enumerate(columna) if en_periodo[m] and v is not None)
    if previo <= 0:
        raise Aviso("El período de comparación no tiene cifras: no se puede calcular un crecimiento.")
    return previo


FALTA_CIFRA = ("Indíqueme el mes, el trimestre o el año y la cifra, por ejemplo: «pon 1.200 en marzo», «pon el trimestre 2 en 9.000», "
               "«el crecimiento del trimestre 3 en 2 %» o «crezca el año 8 %».")


def _periodo(t: Turno, variable: str, entidad: str | plan.Marca, p: PeriodoPedido) -> tuple[dict[int, float], str]:
    if (p.alcance == "trimestre") != (p.trimestre is not None) or (p.total is None) == (p.crecimiento_pct is None):
        raise Pregunta(FALTA_CIFRA)
    clave = "ano" if p.alcance == "ano" else f"T{p.trimestre}"
    en_periodo, nombre = plan.MESES_PERIODO[clave], PERIODOS[clave]
    abiertos = en_periodo & ~t.base.cerrado
    if variable in ("participacion", "cobertura"):
        if p.total is None:
            raise Aviso("El crecimiento solo se puede pedir para el mercado y la evacuación.")
        if not abiertos.any():
            raise Aviso(f"El {nombre} no tiene meses abiertos.")
        valor = p.total / 100 if variable == "participacion" else p.total
        return {int(m) + 1: valor for m in np.flatnonzero(abiertos)}, f"{_formato(variable, valor)} en cada mes abierto del {nombre.replace('total ', '')}"

    objetivo, detalle = p.total, ""
    if p.crecimiento_pct is not None:
        if p.crecimiento_pct <= -100:
            raise Aviso("El crecimiento no puede ser de -100 % o menos.")
        previo = _total_en_pantalla(t, variable, entidad, en_periodo)
        objetivo = previo * (1 + p.crecimiento_pct / 100)
        detalle = f" ({f'{p.crecimiento_pct:+.1f} %'.replace('.', ',')} frente a {cifra(previo)})"
    fila = t.actual.merc[t.base.mercados.index(entidad)] if variable == "mercado" else t.actual.evac[t.base.marcas.index(entidad)]
    actual = np.nan_to_num(fila)
    residual = objetivo - float(actual[en_periodo & t.base.cerrado].sum())
    suma = float(actual[abiertos].sum())
    if residual < 0:
        raise Aviso(f"{cifra(objetivo)} es menor que lo ya cerrado en el {nombre}.")
    if suma <= 0:
        raise Aviso("No hay cifras actuales sobre las que repartir proporcionalmente.")
    valores = {int(m) + 1: float(v) for m, v in zip(np.flatnonzero(abiertos), actual[abiertos] * residual / suma)}
    return valores, f"{nombre} {cifra(objetivo)}{detalle}, repartido proporcionalmente entre los meses"


def _describir(variable: str, valores: dict[int, float]) -> str:
    meses = sorted(valores)
    if len(meses) > 2 and len(set(valores.values())) == 1 and meses == list(range(meses[0], meses[-1] + 1)):
        return f"{_formato(variable, valores[meses[0]])} en cada mes de {MESES[meses[0] - 1]} a {MESES[meses[-1] - 1]}"
    return ", ".join(f"{MESES[m - 1]} {_formato(variable, valores[m])}" for m in meses)


def fijar_celdas(t: Turno, p: PedidoFijarCeldas) -> Resultado:
    abiertos = [int(m) + 1 for m in np.flatnonzero(~t.base.cerrado)] if p.cada_mes is not None else []
    pedidos = {**{m: p.cada_mes for m in abiertos}, **p.valores}
    periodos = [x for x in p.periodos if not pedidos or x.total is not None or x.crecimiento_pct is not None]
    if not pedidos and not periodos:
        raise Pregunta(FALTA_CIFRA)
    entidad = _entidad(t, p)
    valores: dict[int, float] = {m: v / 100 if p.variable == "participacion" else v for m, v in pedidos.items()}
    partes = [_describir(p.variable, valores)] if valores else []
    ocupados = {m - 1 for m in valores}
    for periodo in periodos:
        del_periodo, descripcion = _periodo(t, p.variable, entidad, periodo)
        if del_periodo == valores:
            continue
        meses = set(np.flatnonzero(plan.MESES_PERIODO["ano" if periodo.alcance == "ano" else f"T{periodo.trimestre}"]).tolist())
        if ocupados & meses:
            raise Aviso("Los períodos pedidos se solapan (un mes, un trimestre o el año repiten meses). Pida cada mes una sola vez.")
        ocupados |= meses
        valores.update(del_periodo)
        partes.append(descripcion)
    nombre = entidad if p.variable == "mercado" else f"{VARIABLES[p.variable].capitalize()} de {_nombre(t, entidad)}"
    return Resultado(
        texto=f"{nombre}: {'; '.join(partes)}.", titulo=f"Nueva Proyección · {nombre}",
        operaciones=[s.FijarCeldas(tipo="fijar_celdas", variable=p.variable, **_campos(entidad), valores=valores)],
        evaluada=(entidad, max(valores.values())) if p.variable == "participacion" else None,
    )


def copiar_forecast(t: Turno, p: PedidoCopiarForecast) -> Resultado:
    base = t.base
    todo = p.todas and not DICE_TODO.isdisjoint(palabras(t.mensaje))
    pedidas = list(VARIABLES) if todo else [v for v in VARIABLES if v in p.variables]
    if not pedidas or (p.todas and not todo):
        raise Pregunta(FALTA_VARIABLE)
    if {"participacion", "evacuacion"} <= set(pedidas):
        if "mercado" not in pedidas:
            raise Pregunta("La participación y la evacuación no se fijan a la vez: una se calcula de la otra. ¿Cuál copio?")
        pedidas.remove("participacion")
    mercado = _si_la_nombro(t, p.mercado, t.mercados)
    mercados = [_mercado(t, mercado)] if mercado else t.mercados
    marca = _si_la_nombro(t, p.marca, t.marcas(mercados))
    marcas = [_marca(t, marca, mercado)] if marca else [m for m in base.marcas if m.mercado in mercados]
    if marca:
        mercados = [marcas[0].mercado]
    with np.errstate(divide="ignore", invalid="ignore"):
        forecast = {
            "mercado": base.merc_fcst, "evacuacion": base.evac_fcst,
            "participacion": base.evac_fcst / base.merc_fcst[base.idx_mercado], "cobertura": base.coloc_fcst / base.evac_fcst,
        }
    elegidos = ~base.cerrado & np.isin(np.arange(1, plan.N_MESES + 1), p.meses or range(1, plan.N_MESES + 1))
    operaciones = []
    for variable in pedidas:
        todas, elegidas = (base.mercados, mercados) if variable == "mercado" else (base.marcas, marcas)
        for entidad in elegidas:
            fila = forecast[variable][todas.index(entidad)]
            valores = {int(m) + 1: float(fila[m]) for m in np.flatnonzero(elegidos & np.isfinite(fila))}
            if valores:
                operaciones.append(s.FijarCeldas(tipo="fijar_celdas", variable=variable, **_campos(entidad), valores=valores))
    if not operaciones:
        raise Aviso("El plan que se ve no tiene forecast en esos meses para copiar: están cerrados o vacíos.")
    nombres = ", ".join(VARIABLES[v] for v in pedidas)
    meses = "meses abiertos" if (elegidos == ~base.cerrado).all() else ", ".join(MESES[m] for m in np.flatnonzero(elegidos))
    return Resultado(texto=f"Forecast de {nombres} en {', '.join(_nombre(t, x) for x in (marcas if marca else mercados))}, {meses} de {t.contexto.ano}.",
                     titulo=f"Copiar el forecast: {nombres}", operaciones=operaciones)


def fijar_restriccion(t: Turno, p: PedidoFijarRestriccion) -> Resultado:
    entidad = _entidad(t, p)
    if p.cobertura_historica and p.variable == "cobertura":
        valor = float(t.base.cob_hist[t.base.marcas.index(entidad)])
    elif p.valor is None:
        raise Pregunta(FALTA_CIFRA)
    else:
        valor = p.valor / 100 if p.variable == "participacion" else p.valor
    op = s.FijarRestriccion(tipo="fijar_restriccion", variable=p.variable, **_campos(entidad), periodo=p.periodo, valor=valor, metodo=p.metodo)
    nombre = f"{VARIABLES[p.variable].capitalize()} de {_nombre(t, entidad)}"
    return Resultado(texto=f"{nombre}: meta de {_formato(p.variable, valor)} para el {PERIODOS[p.periodo].replace('total ', '')}.", titulo=f"Meta · {nombre}",
                     operaciones=[op], evaluada=(entidad, valor) if p.variable == "participacion" else None)


def redistribuir_marcas(t: Turno, p: PedidoRedistribuir) -> Resultado:
    en_la_linea = replace(t, mercado_visible=None)
    focos = {_marca(en_la_linea, f.marca, f.mercado): f.cifra for f in p.focos}
    op = s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo=p.periodo, focos=[s.Foco(**m._asdict(), cifra=v) for m, v in focos.items()], total_linea=p.total_linea, metodo=p.metodo)
    metodo = "la proporción del forecast" if p.metodo == "forecast" else "el peso histórico de los últimos 12 meses"
    return Resultado(
        texto=(f"Evacuación de {', '.join(f'{_nombre(t, m)} {cifra(v)}' for m, v in focos.items())}, con total línea {cifra(p.total_linea)}; "
               f"las demás marcas reciben el resto según {metodo}."),
        titulo="Marcas foco y total línea", operaciones=[op],
    )


def cambiar_modo_calculo(t: Turno, p: PedidoCambiarModo) -> Resultado:
    marca = _marca(t, p.marca, p.mercado)
    fija = "evacuacion" if p.deriva == "participacion" else "participacion"
    op = s.CambiarModo(tipo="cambiar_modo", **_campos(marca), deriva=p.deriva, meses=p.meses)
    return Resultado(texto=f"{_nombre(t, marca)}: la {VARIABLES[p.deriva]} se calcula a partir de la {VARIABLES[fija]}.",
                     titulo=f"Modo de cálculo de {_nombre(t, marca)}", operaciones=[op])


def registrar_evento(t: Turno, p: PedidoEvento) -> Resultado:
    marca = _marca(t, p.marca, p.mercado)
    op = s.RegistrarEvento(tipo="registrar_evento", **_campos(marca), mes=p.mes, nombre=p.nombre, monto=p.monto)
    return Resultado(texto=f"{p.nombre} de {_nombre(t, marca)} en {MESES[p.mes - 1]} por {cifra(p.monto)}: suma a la colocación y al inventario.",
                     titulo=f"{p.nombre} de {_nombre(t, marca)}", operaciones=[op])


def _crecimiento(serie: pd.Series) -> float | None:
    if len(serie) < 24:
        return None
    return float(serie.iloc[-12:].sum() / serie.iloc[-24:-12].sum() - 1)


def _serie_mercado(t: Turno, mercado: str) -> pd.Series:
    reales = t.base.datos.dropna(subset=["mercado_real"])
    return reales[reales["mercado"] == mercado].groupby("periodo")["mercado_real"].first()


def consultar_mercado(t: Turno, _p: ConFiltros) -> Resultado:
    partes = [f"{m} creció {pct(c)} en los últimos 12 meses frente a los 12 anteriores"
              for m in t.mercados if (c := _crecimiento(_serie_mercado(t, m))) is not None]
    return Resultado(texto="; ".join(partes) + "." if partes else "No hay dos años de historia para medir el crecimiento del mercado.",
                     graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "mercado", None)])


def analizar_competidores(t: Turno, _p: ConFiltros) -> Resultado:
    reales = t.base.datos.dropna(subset=["mercado_real"])
    competidores = reales[~reales["es_tq"] & reales["mercado"].isin(t.mercados)].assign(cuota=lambda d: d["evacuacion_real"] / d["mercado_real"])
    if competidores.empty:
        raise Aviso("No hay competidores registrados en el plan que se ve.")
    periodos = sorted(competidores["periodo"].unique())[-plan.VENTANA_ESTACIONALIDAD:]
    cambio = competidores.pivot_table(index="marca", columns="periodo", values="cuota", aggfunc="first")[periodos]
    cambio = (cambio.iloc[:, -1] - cambio.iloc[:, 0]).sort_values(ascending=False)
    return Resultado(texto=f"El competidor que más gana participación es {cambio.index[0]} ({puntos(cambio.iloc[0])} en 12 meses).",
                     graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "competidores", t.mercados[0])])


def explicar_forecast(t: Turno, _p: ConFiltros) -> Resultado:
    base, abiertos = t.base, ~t.base.cerrado
    pico = MESES[int(np.argmax(np.nanmean(base.estacionalidad_merc, axis=0)))]
    partes = [
        f"para {m} proyecta {cifra(np.nansum(base.merc_fcst[base.mercados.index(m), abiertos]))} en los meses abiertos, "
        f"extendiendo el crecimiento de {pct(c)} del último año"
        for m in t.mercados if (c := _crecimiento(_serie_mercado(t, m))) is not None
    ]
    texto = ("El forecast " + "; ".join(partes) + f". Repite la estacionalidad de los últimos 12 meses, con el pico en {pico}, "
             f"y supone que cada marca mantiene la participación promedio de sus últimos {plan.VENTANA_COBERTURA} meses. "
             "Si su cifra es distinta, el supuesto a cambiar es el crecimiento del mercado o la participación.")
    return Resultado(texto=texto, graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "plan_vs_forecast", None)])


def _destino(t: Turno, mercado: str, marca: str | None, participacion_pct: float | None = None) -> a.Navegacion:
    c = t.contexto
    consulta = "" if participacion_pct is None else "?" + urlencode({"marca": marca, "participacion": participacion_pct})
    return a.Navegacion(pantalla=VIABILIDAD + consulta, filtros={
        "pais": c.pais, "tipo_venta": c.tipo_venta, "linea": c.linea, "mercado": mercado, "marca": marca, "escenario": t.escenario or "PPTO"})


def evaluar_participacion(t: Turno, marca: plan.Marca, participacion: float) -> Resultado:
    v = viabilidad(t.base, *marca, participacion)
    del_ano_siguiente = t.contexto.ano == plan.ano_en_curso(t.df) + 1
    return Resultado(texto=texto_viabilidad(v, _nombre(t, marca)), viabilidad=v,
                     evaluacion=_destino(t, *marca) if del_ano_siguiente else None)


def evaluar_viabilidad(t: Turno, p: PedidoViabilidad) -> Resultado:
    en_curso = plan.ano_en_curso(t.df)
    if t.contexto.ano != en_curso + 1:
        raise Aviso(f"La viabilidad se evalúa sobre el plan de {en_curso + 1}; la pantalla está en {t.contexto.ano}.")
    marca = _si_la_nombro(t, p.marca, t.marcas(t.base.mercados)) or t.marca_visible
    if marca is None and p.participacion_pct is None:
        mercado = _mercado(t, p.mercado)
    elif marca == t.marca_visible and not _si_la_nombro(t, p.mercado, t.mercados):
        mercado, marca = _con_su_mercado(t, marca, t.mercados)
    else:
        mercado, marca = _marca(t, marca, p.mercado)
    try:
        e = evaluar(t.df, s.SolicitudViabilidad(
            escenario=t.escenario or "PPTO", pais=t.contexto.pais, tipo_venta=t.contexto.tipo_venta, linea=t.contexto.linea, mercado=mercado, marca=marca,
            planes=[*t.planes, s.PlanDeContexto(contexto=t.contexto, operaciones=t.operaciones)],
            participacion=None if p.participacion_pct is None else p.participacion_pct / 100))
    except plan.ContradiccionError as error:
        raise Aviso(" ".join(error.errores)) from error
    destino = _destino(t, mercado, marca, p.participacion_pct)
    return Resultado(texto=e.conclusion, viabilidad=e.techo, veredicto=e.veredicto, evaluacion=destino, navegacion=destino, pedido=p)


def calcular_cobertura_historica(t: Turno, p: PedidoMarca) -> Resultado:
    marca = _marca(t, p.marca, p.mercado)
    b = t.base.marcas.index(marca)
    minimo, maximo = t.base.rango_dias[b]
    return Resultado(
        texto=(f"La cobertura de los últimos {plan.VENTANA_COBERTURA} meses de {_nombre(t, marca)} es {_formato('cobertura', float(t.base.cob_hist[b]))}; con ella los días "
               f"de inventario se mantienen cerca de su rango histórico ({minimo:.0f} a {maximo:.0f} días). "
               f"Para usarla en el plan pida «aplica la cobertura histórica de {_nombre(t, marca)}»."),
        graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "inventario", _nombre(t, marca))],
    )


def pedir_dato(_t: Turno, p: PedidoDato) -> Resultado:
    raise (Aviso if p.falta == "no_disponible" else Pregunta)({
        "variable": FALTA_VARIABLE,
        "periodo_o_cifra": FALTA_CIFRA,
        "marcas_foco": ("Necesito las marcas foco con su cifra y el total línea, por ejemplo: "
                        "«marcas foco: Marca A en 60.000, total línea 150.000, el resto por peso histórico»."),
        "evento": "Indíqueme la marca, el mes y el monto, por ejemplo: «llenado de piscina de Marca B en marzo por 5.000».",
        "no_disponible": "Eso todavía no lo puedo hacer. " + AYUDA,
    }[p.falta])


@dataclass(frozen=True)
class Herramienta:
    descripcion: str
    pedido: type[Parametros]
    funcion: Callable[[Turno, Any], Resultado]

    def ejecutar(self, t: Turno, pedido: Parametros) -> Resultado:
        _validar_filtros(t, pedido)
        return self.funcion(t, pedido)


_PEDIR_DATO = Herramienta("Pide al Planner el dato que falta, sin adivinarlo. El mercado y la marca no se piden aquí: llama la herramienta sin ellos y el sistema los pregunta.",
                          PedidoDato, pedir_dato)

HERRAMIENTAS: dict[str, dict[str, Herramienta]] = {
    "analista": {
        "consultar_mercado": Herramienta("Cómo está y cuánto crece el mercado, con su gráfico.", ConFiltros, consultar_mercado),
        "analizar_competidores": Herramienta("Qué competidores ganan o pierden participación, con su gráfico.", ConFiltros, analizar_competidores),
        "explicar_forecast": Herramienta("Por qué el forecast da esa cifra y qué supuestos usa.", ConFiltros, explicar_forecast),
        "evaluar_viabilidad": Herramienta(
            "Evalúa la viabilidad del plan: ritmos, crecimiento y mensualización contra la historia, escenarios anteriores y forecast, con un veredicto. "
            "También si una participación es alcanzable. Úsala para «evalúa la viabilidad», «¿es viable?», «¿el plan es consistente?», «¿tiene sentido?».",
            PedidoViabilidad, evaluar_viabilidad),
        "calcular_cobertura_historica": Herramienta("Qué cobertura se sugiere para una marca según su historia; no la aplica.", PedidoMarca,
                                                    calcular_cobertura_historica),
        "pedir_dato": _PEDIR_DATO,
    },
    "planificador": {
        "fijar_celdas": Herramienta(
            "Pone cifras de una variable en meses, trimestres o el año, o las hace crecer. Es la herramienta por defecto para poner, dejar, fijar o "
            "cambiar cifras. La participación va en % (18 es 18 %) y la cobertura es un índice (1,2).", PedidoFijarCeldas, fijar_celdas),
        "copiar_forecast": Herramienta("Copia al plan las cifras del forecast. Si el mensaje no dice qué variable, llámala sin variables: el sistema la pregunta.",
                                       PedidoCopiarForecast, copiar_forecast),
        "fijar_restriccion": Herramienta(
            "Fija una meta de período que el motor reparte. Úsala solo si el mensaje pide un método de reparto (estacionalidad, forecast, partes iguales), "
            "habla del resto del año, o pide aplicar la cobertura histórica.", PedidoFijarRestriccion, fijar_restriccion),
        "redistribuir_marcas": Herramienta("Fija marcas foco y un total línea y reparte el resto entre las demás marcas.", PedidoRedistribuir,
                                           redistribuir_marcas),
        "cambiar_modo_calculo": Herramienta("Cambia si se calcula la participación o la evacuación de una marca.", PedidoCambiarModo, cambiar_modo_calculo),
        "registrar_evento": Herramienta("Registra un llenado de piscina u otro evento comercial de una marca.", PedidoEvento, registrar_evento),
        "pedir_dato": _PEDIR_DATO,
    },
}
DISPONIBLES = frozenset(nombre for del_agente in HERRAMIENTAS.values() for nombre in del_agente)
