import logging
import re
import unicodedata
from dataclasses import dataclass
from typing import Callable, Protocol

import numpy as np
import pandas as pd
from anthropic import Anthropic

from modules.asistente import llm
from modules.asistente import schemas as a
from modules.planeacion import schemas as s
from modules.planeacion import service as plan

logger = logging.getLogger(__name__)

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
MARGEN_AMARILLO = 0.01
ORDEN = re.compile(r"\b(pon|ponga|poner|ponle|deja|deje|dejar|dejame|fija|fije|fijar|coloca|coloque|colocar|crezca|quede)\b")
NUMERO = r"(\d[\d.]*(?:,\d+)?)"
AYUDA = (
    "Puedo ayudarle con: «¿cómo está el mercado y la competencia?», «¿por qué el forecast da eso?», "
    "«fija la participación de Marca A en 18 %», «¿es viable la participación de Marca A?», "
    "«sugiere la cobertura de Marca B», «copia el forecast», «marcas foco: Marca A en 60.000, total línea 150.000, el resto por peso histórico» "
    "y «llenado de piscina de Marca B en marzo por 5.000»."
)


def _normalizar(texto: str) -> str:
    sin_tildes = unicodedata.normalize("NFKD", texto.lower())
    return "".join(c for c in sin_tildes if not unicodedata.combining(c))


def _numero(texto: str) -> float:
    return float(texto.replace(".", "").replace(",", "."))


def _cifra(valor: float) -> str:
    return f"{valor:,.0f}".replace(",", ".")


def _pct(valor: float) -> str:
    return f"{valor * 100:.1f} %".replace(".", ",")


def _puntos(valor: float) -> str:
    return f"{valor * 100:+.1f} pp".replace(".", ",")


def _marca_mencionada(base: plan.Base, texto: str) -> str | None:
    return next((m for m in base.marcas if _normalizar(m) in texto), None)


def viabilidad(base: plan.Base, marca: str, propuesta: float) -> a.Viabilidad:
    datos = base.datos.dropna(subset=["mercado_real"])
    cuota = datos.assign(cuota=datos["evacuacion_real"] / datos["mercado_real"])
    maximo = float(cuota.loc[cuota["marca"] == marca, "cuota"].max())
    mercado = base.mercado_de[base.marcas.index(marca)]
    competidores = cuota[(cuota["mercado"] == mercado) & ~cuota["es_tq"]]
    periodos = sorted(competidores["periodo"].unique())[-plan.VENTANA_ESTACIONALIDAD:]
    serie = competidores.pivot_table(index="marca", columns="periodo", values="cuota", aggfunc="first")[periodos]
    ganancia = float(np.clip(serie.iloc[:, -1] - serie.iloc[:, 0], 0, None).sum())
    techo = maximo - ganancia
    semaforo = "verde" if propuesta <= techo else "amarillo" if propuesta <= techo + MARGEN_AMARILLO else "rojo"
    return a.Viabilidad(semaforo=semaforo, propuesta=propuesta, techo=techo, maximo_historico=maximo, ganancia_competidores=ganancia)


def _texto_viabilidad(v: a.Viabilidad, marca: str) -> str:
    lectura = {"verde": "luce alcanzable", "amarillo": "es exigente", "rojo": "luce poco alcanzable"}[v.semaforo]
    return (f"La participación de {_pct(v.propuesta)} para {marca} {lectura}: su máximo histórico es {_pct(v.maximo_historico)} "
            f"y los competidores que crecen ganaron {_puntos(v.ganancia_competidores)} en el último año, así que el techo estimado "
            f"es {_pct(v.techo)}.")


def _proponer(df, contexto, operaciones, titulo, razonamiento, propuesta) -> a.Propuesta:
    simulacion = plan.simular(df, contexto, operaciones, propuesta)
    return a.Propuesta(titulo=titulo, razonamiento=razonamiento, operaciones=propuesta, simulacion=simulacion)


@dataclass(frozen=True)
class Turno:
    df: pd.DataFrame
    contexto: s.Contexto
    operaciones: list[s.Operacion]
    base: plan.Base
    actual: plan.Resultado
    texto: str
    marca: str | None
    mensaje: str = ""
    cliente: Anthropic | None = None
    modelo: str = ""
    mercado_visible: str | None = None
    escenario: str | None = None
    planes: tuple[s.PlanDeContexto, ...] = ()


def _viabilidad(t: Turno) -> a.RespuestaAsistente:
    if not t.marca:
        return a.RespuestaAsistente(texto="¿De qué marca quiere evaluar la viabilidad?")
    b = t.base.marcas.index(t.marca)
    propuesta = float(t.actual.evac[b].sum() / t.actual.merc[t.base.idx_mercado[b]].sum())
    v = viabilidad(t.base, t.marca, propuesta)
    return a.RespuestaAsistente(texto=_texto_viabilidad(v, t.marca), viabilidad=v,
                                graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "competidores", t.base.mercado_de[b])])


def _participacion(t: Turno) -> a.RespuestaAsistente:
    porcentaje = re.search(NUMERO + r"\s*%", t.texto)
    if not t.marca or not porcentaje:
        return a.RespuestaAsistente(texto="Indíqueme la marca y la participación, por ejemplo: «fija la participación de Marca A en 18 %».")
    valor = _numero(porcentaje.group(1)) / 100
    v = viabilidad(t.base, t.marca, valor)
    op = s.FijarRestriccion(tipo="fijar_restriccion", variable="participacion", entidad=t.marca, periodo="ano", valor=valor)
    propuesta = _proponer(t.df, t.contexto, t.operaciones, f"Participación {t.base.ano} de {t.marca} en {_pct(valor)}",
                          _texto_viabilidad(v, t.marca) + " El motor reparte la participación siguiendo la curva del mercado.", [op])
    return a.RespuestaAsistente(texto="Preparé la propuesta; revise el impacto antes de aprobarla.", propuesta=propuesta, viabilidad=v)


def _cobertura(t: Turno) -> a.RespuestaAsistente:
    if not t.marca:
        return a.RespuestaAsistente(texto="¿Para qué marca sugiero la cobertura?")
    b = t.base.marcas.index(t.marca)
    historica, (minimo, maximo) = float(t.base.cob_hist[b]), t.base.rango_dias[b]
    op = s.FijarRestriccion(tipo="fijar_restriccion", variable="cobertura", entidad=t.marca, periodo="resto", valor=historica)
    razon = (f"La cobertura de los últimos {plan.VENTANA_COBERTURA} meses de {t.marca} es {historica:.2f}".replace(".", ",", 1)
             + f"; con ella los días de inventario se mantienen cerca de su rango histórico ({minimo:.0f} a {maximo:.0f} días).")
    propuesta = _proponer(t.df, t.contexto, t.operaciones, f"Cobertura histórica para {t.marca}", razon, [op])
    if not propuesta.simulacion.impactos:
        return a.RespuestaAsistente(texto=f"La cobertura de {t.marca} ya es la histórica; no hay cambios que proponer. {razon}")
    return a.RespuestaAsistente(texto="Le sugiero volver a la cobertura histórica.", propuesta=propuesta,
                                graficos=[plan.tablero(t.df, t.contexto, t.operaciones, "inventario", t.marca)])


def _ayuda(_t: Turno) -> a.RespuestaAsistente:
    return a.RespuestaAsistente(texto=AYUDA)


class Enrutador(Protocol):
    def elegir(self, texto: str) -> str: ...


class EnrutadorPorReglas:
    REGLAS = (
        (("copi", "pasa el forecast", "pasar el forecast", "trae el forecast"), "copiar_forecast"),
        (("foco", "reparte"), "marcas_foco"),
        (("llenado", "piscina", "evento"), "eventos"),
        (("viab", "alcanzable"), "viabilidad"),
        (("participacion",), "participacion"),
        (("cobertura",), "cobertura"),
        (("forecast", "pronostico", "por que"), "forecast"),
        (("mercado", "competen"), "mercado"),
    )

    def elegir(self, texto: str) -> str:
        return next((agente for claves, agente in self.REGLAS if any(c in texto for c in claves)), "ayuda")


def responder(df: pd.DataFrame, solicitud: a.SolicitudMensaje, enrutador: Enrutador = EnrutadorPorReglas(),
              cliente: Anthropic | None = None, modelo: str = "") -> a.RespuestaAsistente:
    base, actual = plan.calcular(df, solicitud.contexto, solicitud.operaciones)
    texto = re.sub(r"\bsom\b", "participacion", _normalizar(solicitud.mensaje))
    turno = Turno(df, solicitud.contexto, solicitud.operaciones, base, actual, texto, _marca_mencionada(base, texto),
                  solicitud.mensaje, cliente, modelo, solicitud.mercado, solicitud.escenario, tuple(solicitud.planes))
    agente = solicitud.tema if solicitud.tema and _solo_variables(texto) else enrutador.elegir(texto)
    if cliente and (agente == "ayuda" or (agente in ("mercado", "forecast") and ORDEN.search(texto))):
        agente = "cifras"
    if agente not in AGENTES:
        logger.warning("El enrutador eligió un agente inexistente: %s", agente)
        agente = "ayuda"
    respuesta = AGENTES[agente](turno)
    agente = respuesta.agente or agente
    tema = "copiar_forecast" if agente == "copiar_forecast" else solicitud.tema if agente == "ayuda" else None
    return respuesta.model_copy(update={"agente": agente, "tema": tema})


def _marcas_foco(t: Turno) -> a.RespuestaAsistente:
    base, texto = t.base, t.texto
    focos = {}
    for m in base.marcas:
        encontrado = re.search(re.escape(_normalizar(m)) + r"\s*(?:en|=|:)?\s*" + NUMERO, texto)
        if encontrado:
            focos[m] = _numero(encontrado.group(1))
    total = re.search(r"total(?: linea)?\s*(?:en|de|=|:)?\s*" + NUMERO, texto)
    if not focos or not total:
        return a.RespuestaAsistente(texto="Necesito las marcas foco con su cifra y el total línea, por ejemplo: "
                                          "«marcas foco: Marca A en 60.000, total línea 150.000, el resto por peso histórico».")
    metodo = "forecast" if "forecast" in texto else "peso_historico"
    op = s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=focos, total_linea=_numero(total.group(1)), metodo=metodo)
    nombre_metodo = "la proporción del forecast" if metodo == "forecast" else "el peso histórico de los últimos 12 meses"
    razon = (f"Fijo la evacuación {base.ano} de {', '.join(focos)} y reparto el residual del total línea entre las demás marcas "
             f"según {nombre_metodo}; cada marca se mensualiza con su estacionalidad.")
    propuesta = _proponer(t.df, t.contexto, t.operaciones, "Marcas foco y total línea", razon, [op])
    return a.RespuestaAsistente(texto="Preparé la redistribución por marcas.", propuesta=propuesta)


def _evento(t: Turno) -> a.RespuestaAsistente:
    marca, texto = t.marca, t.texto
    mes = next((i + 1 for i, nombre in enumerate(MESES) if nombre in texto), None)
    monto = re.search(r"por\s*" + NUMERO, texto)
    if not marca or not mes or not monto:
        return a.RespuestaAsistente(texto="Indíqueme la marca, el mes y el monto, por ejemplo: «llenado de piscina de Marca B en marzo por 5.000».")
    op = s.RegistrarEvento(tipo="registrar_evento", entidad=marca, mes=mes, nombre="Llenado de piscina", monto=_numero(monto.group(1)))
    razon = f"El llenado suma {_cifra(op.monto)} a la colocación y al inventario de {marca} en {MESES[mes - 1]}, y se refleja en su cobertura."
    propuesta = _proponer(t.df, t.contexto, t.operaciones, f"Llenado de piscina de {marca}", razon, [op])
    return a.RespuestaAsistente(texto="Registré el evento como propuesta.", propuesta=propuesta)


def _crecimiento(serie: pd.Series) -> float | None:
    if len(serie) < 24:
        return None
    return float(serie.iloc[-12:].sum() / serie.iloc[-24:-12].sum() - 1)


def _mercado(t: Turno) -> a.RespuestaAsistente:
    df, contexto, operaciones, base = t.df, t.contexto, t.operaciones, t.base
    reales = base.datos.dropna(subset=["mercado_real"])
    partes = []
    for mercado in base.mercados:
        serie = reales[reales["mercado"] == mercado].groupby("periodo")["mercado_real"].first()
        crecimiento = _crecimiento(serie)
        if crecimiento is not None:
            partes.append(f"{mercado} creció {_pct(crecimiento)} en los últimos 12 meses frente a los 12 anteriores")
    competidores = reales[~reales["es_tq"]].assign(cuota=lambda d: d["evacuacion_real"] / d["mercado_real"])
    periodos = sorted(competidores["periodo"].unique())[-plan.VENTANA_ESTACIONALIDAD:]
    cambio = competidores.pivot_table(index="marca", columns="periodo", values="cuota", aggfunc="first")[periodos]
    cambio = (cambio.iloc[:, -1] - cambio.iloc[:, 0]).sort_values(ascending=False)
    lider = cambio.index[0]
    texto = "; ".join(partes) + f". El competidor que más gana participación es {lider} ({_puntos(cambio.iloc[0])} en 12 meses)."
    graficos = [plan.tablero(df, contexto, operaciones, "mercado", None),
                plan.tablero(df, contexto, operaciones, "competidores", base.mercados[0])]
    return a.RespuestaAsistente(texto=texto, graficos=graficos)


def _explicar_forecast(t: Turno) -> a.RespuestaAsistente:
    df, contexto, operaciones, base = t.df, t.contexto, t.operaciones, t.base
    abiertos = ~base.cerrado
    pesos = np.nanmean(base.estacionalidad_merc, axis=0)
    pico = MESES[int(np.argmax(pesos))]
    reales = base.datos.dropna(subset=["mercado_real"])
    partes = []
    for i, mercado in enumerate(base.mercados):
        serie = reales[reales["mercado"] == mercado].groupby("periodo")["mercado_real"].first()
        crecimiento = _crecimiento(serie)
        fcst = np.nansum(base.merc_fcst[i, abiertos])
        if crecimiento is not None:
            partes.append(f"para {mercado} proyecta {_cifra(fcst)} en los meses abiertos, extendiendo el crecimiento de {_pct(crecimiento)} del último año")
    texto = ("El forecast " + "; ".join(partes) + f". Repite la estacionalidad de los últimos 12 meses, con el pico en {pico}, "
             f"y supone que cada marca mantiene la participación promedio de sus últimos {plan.VENTANA_COBERTURA} meses. "
             "Si su cifra es distinta, el supuesto a cambiar es el crecimiento del mercado o la participación.")
    return a.RespuestaAsistente(texto=texto, graficos=[plan.tablero(df, contexto, operaciones, "plan_vs_forecast", None)])


def _cifras(t: Turno) -> a.RespuestaAsistente:
    if t.mercado_visible and t.mercado_visible not in t.base.mercados:
        return a.RespuestaAsistente(texto=f"«{t.mercado_visible}» no es un mercado del plan que se ve.")
    mercados = [t.mercado_visible] if t.mercado_visible else t.base.mercados
    abiertos = [m + 1 for m in range(plan.N_MESES) if not t.base.cerrado[m]]
    try:
        r = llm.interpretar(t.cliente, t.modelo, t.mensaje, t.contexto, mercados, abiertos, t.mercado_visible)
    except llm.ErrorLLM:
        return a.RespuestaAsistente(texto="No pude interpretar la instrucción en este momento. " + AYUDA)
    if r.instruccion is None:
        if r.charla:
            return a.RespuestaAsistente(texto=r.texto, agente="ayuda")
        return a.RespuestaAsistente(texto=r.texto) if r.texto else _ayuda(t).model_copy(update={"agente": "ayuda"})
    resultado = _operacion(t, r.instruccion)
    if isinstance(resultado, str):
        return a.RespuestaAsistente(texto=resultado)
    op, descripcion = resultado
    razon = f"Fijo la Nueva Proyección {t.contexto.ano} de {op.entidad}: {descripcion}. Cada mes sigue siendo editable hasta guardar."
    propuesta = _proponer(t.df, t.contexto, t.operaciones, f"Nueva Proyección de {op.entidad}", razon, [op])
    if not propuesta.simulacion.valida:
        return a.RespuestaAsistente(texto="No se pudo aplicar: " + " ".join(propuesta.simulacion.errores), propuesta=propuesta)
    return a.RespuestaAsistente(texto=f"{op.entidad}: {descripcion}. Queda pendiente hasta «Guardar».", propuesta=propuesta)


def _total_en_pantalla(t: Turno, mercado: str, en_periodo: np.ndarray) -> float | str:
    if t.escenario is None:
        return "El crecimiento solo se puede pedir desde SO Móvil."
    sol = s.SolicitudSoMovil(escenario=t.escenario, pais=t.contexto.pais, tipo_venta=t.contexto.tipo_venta, linea=t.contexto.linea, mercado=mercado,
                             planes=list(t.planes))
    informe = plan.so_movil(t.df, sol)
    if informe.ano + 1 != t.contexto.ano:
        return f"El crecimiento se calcula sobre el año siguiente al año en curso ({informe.ano}); la pantalla está en {t.contexto.ano}."
    columna = next(c for c in informe.columnas if c.clave == "nueva_0").valores
    previo = sum(v for m, v in enumerate(columna) if en_periodo[m] and v is not None)
    return previo if previo > 0 else "El período de comparación no tiene cifras: no se puede calcular un crecimiento."


def _periodo(t: Turno, mercado: str, p: llm.Periodo) -> tuple[dict[int, float], str] | str:
    periodo, nombre = ("ano", "total año") if p.alcance == "ano" else (f"T{p.trimestre}", f"trimestre {p.trimestre}")
    en_periodo = plan.MESES_PERIODO[periodo]
    objetivo, detalle = p.total, ""
    if p.crecimiento_pct is not None:
        previo = _total_en_pantalla(t, mercado, en_periodo)
        if isinstance(previo, str):
            return previo
        objetivo = previo * (1 + p.crecimiento_pct / 100)
        detalle = f" ({f'{p.crecimiento_pct:+.1f} %'.replace('.', ',')} frente a {_cifra(previo)})"
    actual = np.nan_to_num(t.actual.merc[t.base.mercados.index(mercado)])
    abiertos = en_periodo & ~t.base.cerrado
    residual = objetivo - float(actual[en_periodo & t.base.cerrado].sum())
    suma = float(actual[abiertos].sum())
    if residual < 0:
        return f"{_cifra(objetivo)} es menor que lo ya cerrado en el {nombre}."
    if suma <= 0:
        return "No hay cifras actuales sobre las que repartir proporcionalmente."
    valores = {int(m) + 1: float(v) for m, v in zip(np.flatnonzero(abiertos), actual[abiertos] * residual / suma)}
    return valores, f"{nombre} {_cifra(objetivo)}{detalle}, repartido proporcionalmente entre los meses"


def _operacion(t: Turno, i: llm.Instruccion) -> tuple[s.FijarCeldas, str] | str:
    valores: dict[int, float] = dict(i.valores or {})
    partes = [", ".join(f"{MESES[mes - 1]} {_cifra(valor)}" for mes, valor in valores.items())] if valores else []
    ocupados = np.zeros(plan.N_MESES, dtype=bool)
    ocupados[[m - 1 for m in valores]] = True
    for p in i.periodos:
        en_periodo = plan.MESES_PERIODO["ano" if p.alcance == "ano" else f"T{p.trimestre}"]
        if (ocupados & en_periodo).any():
            return "Los períodos pedidos se solapan (un mes, un trimestre o el año repiten meses). Pida cada mes una sola vez."
        ocupados |= en_periodo
        resultado = _periodo(t, i.mercado, p)
        if isinstance(resultado, str):
            return resultado
        valores.update(resultado[0])
        partes.append(resultado[1])
    return s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad=i.mercado, valores=valores), "; ".join(partes)


VARIABLES = {"mercado": "mercado", "participacion": "participación", "evacuacion": "evacuación", "cobertura": "cobertura"}
TODAS = re.compile(r"\btod[ao]s?\b")
RELLENO = {"y", "el", "la", "las", "los", "de", "del", "a", "para", "solo", "variable", "variables", "copia", "copie", "copiar", "por", "favor",
           "tambien", "ahora", "igual", "lo", "mismo", "con", "forecast"}


def _solo_variables(texto: str) -> bool:
    palabras = [p for p in re.findall(r"\w+", texto) if p not in RELLENO]
    return bool(palabras) and all(p in VARIABLES or TODAS.fullmatch(p) for p in palabras)


def _copiar_forecast(t: Turno) -> a.RespuestaAsistente:
    base = t.base
    if t.mercado_visible and t.mercado_visible not in base.mercados:
        return a.RespuestaAsistente(texto=f"«{t.mercado_visible}» no es un mercado del plan que se ve.")
    pedidas = [v for v in VARIABLES if v in t.texto]
    if not pedidas and TODAS.search(t.texto):
        pedidas = list(VARIABLES)
    if not pedidas:
        return a.RespuestaAsistente(
            texto="¿Qué variable del forecast copio al plan: mercado, participación (SOM), evacuación, cobertura o todas?")
    if {"participacion", "evacuacion"} <= set(pedidas):
        if "mercado" not in pedidas:
            return a.RespuestaAsistente(texto="La participación y la evacuación no se fijan a la vez: una se calcula de la otra. ¿Cuál copio?")
        pedidas.remove("participacion")

    mercados = [t.mercado_visible] if t.mercado_visible else base.mercados
    marcas = [m for m, mercado in zip(base.marcas, base.mercado_de) if mercado in mercados]
    with np.errstate(divide="ignore", invalid="ignore"):
        forecast = {
            "mercado": base.merc_fcst, "evacuacion": base.evac_fcst,
            "participacion": base.evac_fcst / base.merc_fcst[base.idx_mercado], "cobertura": base.coloc_fcst / base.evac_fcst,
        }
    operaciones = []
    for variable in pedidas:
        todas, elegidas = (base.mercados, mercados) if variable == "mercado" else (base.marcas, marcas)
        for entidad in elegidas:
            fila = forecast[variable][todas.index(entidad)]
            valores = {int(m) + 1: float(fila[m]) for m in np.flatnonzero(~base.cerrado & np.isfinite(fila))}
            if valores:
                operaciones.append(s.FijarCeldas(tipo="fijar_celdas", variable=variable, entidad=entidad, valores=valores))
    if not operaciones:
        return a.RespuestaAsistente(texto="El plan que se ve no tiene forecast en meses abiertos para copiar.")

    nombres = ", ".join(VARIABLES[v] for v in pedidas)
    razon = (f"Fijo {nombres} de los meses abiertos de {t.contexto.ano} con el forecast vigente en {', '.join(mercados)}; "
             "reemplaza lo digitado en esas celdas.")
    if "evacuacion" in pedidas:
        razon += " La participación se calcula de la evacuación y el mercado."
    propuesta = _proponer(t.df, t.contexto, t.operaciones, f"Copiar el forecast: {nombres}", razon, operaciones)
    if not propuesta.simulacion.valida:
        texto = "No se puede copiar el forecast: " + " ".join(propuesta.simulacion.errores)
    elif not propuesta.simulacion.impactos:
        texto = f"El plan ya tenía el forecast de {nombres}: las cifras no cambian, solo quedan fijadas hasta «Guardar»."
    else:
        texto = f"Forecast de {nombres} en {', '.join(mercados)}, meses abiertos de {t.contexto.ano}. Queda pendiente hasta «Guardar»."
    return a.RespuestaAsistente(texto=texto, propuesta=propuesta)


AGENTES: dict[str, Callable[[Turno], a.RespuestaAsistente]] = {
    "marcas_foco": _marcas_foco, "eventos": _evento, "viabilidad": _viabilidad, "participacion": _participacion,
    "cobertura": _cobertura, "forecast": _explicar_forecast, "mercado": _mercado, "cifras": _cifras,
    "copiar_forecast": _copiar_forecast, "ayuda": _ayuda,
}
