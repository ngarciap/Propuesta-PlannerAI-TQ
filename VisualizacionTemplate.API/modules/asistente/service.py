import re
import unicodedata

import numpy as np
import pandas as pd

from modules.asistente import schemas as a
from modules.planeacion import schemas as s
from modules.planeacion import service as plan

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
MARGEN_AMARILLO = 0.01  # RN-76
NUMERO = r"(\d[\d.]*(?:,\d+)?)"
AYUDA = (
    "Puedo ayudarle con: «¿cómo está el mercado y la competencia?», «¿por qué el forecast da eso?», "
    "«fija la participación de Marca A en 18 %», «¿es viable la participación de Marca A?», "
    "«sugiere la cobertura de Marca B», «marcas foco: Marca A en 60.000, total línea 150.000, el resto por peso histórico» "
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


def responder(df: pd.DataFrame, solicitud: a.SolicitudMensaje) -> a.RespuestaAsistente:
    contexto, operaciones = solicitud.contexto, solicitud.operaciones
    base, actual = plan.calcular(df, contexto, operaciones)
    texto = _normalizar(solicitud.mensaje)
    marca = _marca_mencionada(base, texto)

    if "foco" in texto or "reparte" in texto:
        return _marcas_foco(df, contexto, operaciones, base, texto)
    if "llenado" in texto or "piscina" in texto or "evento" in texto:
        return _evento(df, contexto, operaciones, marca, texto)
    if "viab" in texto or "alcanzable" in texto:
        if not marca:
            return a.RespuestaAsistente(texto="¿De qué marca quiere evaluar la viabilidad?")
        b = base.marcas.index(marca)
        propuesta = float(actual.evac[b].sum() / actual.merc[base.idx_mercado[b]].sum())
        v = viabilidad(base, marca, propuesta)
        return a.RespuestaAsistente(texto=_texto_viabilidad(v, marca), viabilidad=v,
                                    graficos=[plan.tablero(df, contexto, operaciones, "competidores", base.mercado_de[b])])
    if "participacion" in texto:
        porcentaje = re.search(NUMERO + r"\s*%", texto)
        if not marca or not porcentaje:
            return a.RespuestaAsistente(texto="Indíqueme la marca y la participación, por ejemplo: «fija la participación de Marca A en 18 %».")
        valor = _numero(porcentaje.group(1)) / 100
        v = viabilidad(base, marca, valor)
        op = s.FijarRestriccion(tipo="fijar_restriccion", variable="participacion", entidad=marca, periodo="ano", valor=valor)
        propuesta = _proponer(df, contexto, operaciones, f"Participación {base.ano} de {marca} en {_pct(valor)}",
                              _texto_viabilidad(v, marca) + " El motor reparte la participación siguiendo la curva del mercado.", [op])
        return a.RespuestaAsistente(texto="Preparé la propuesta; revise el impacto antes de aprobarla.", propuesta=propuesta, viabilidad=v)
    if "cobertura" in texto:
        if not marca:
            return a.RespuestaAsistente(texto="¿Para qué marca sugiero la cobertura?")
        b = base.marcas.index(marca)
        historica, (minimo, maximo) = float(base.cob_hist[b]), base.rango_dias[b]
        op = s.FijarRestriccion(tipo="fijar_restriccion", variable="cobertura", entidad=marca, periodo="resto", valor=historica)
        razon = (f"La cobertura de los últimos {plan.VENTANA_COBERTURA} meses de {marca} es {historica:.2f}".replace(".", ",", 1)
                 + f"; con ella los días de inventario se mantienen cerca de su rango histórico ({minimo:.0f} a {maximo:.0f} días).")
        propuesta = _proponer(df, contexto, operaciones, f"Cobertura histórica para {marca}", razon, [op])
        if not propuesta.simulacion.impactos:
            return a.RespuestaAsistente(texto=f"La cobertura de {marca} ya es la histórica; no hay cambios que proponer. {razon}")
        return a.RespuestaAsistente(texto="Le sugiero volver a la cobertura histórica.", propuesta=propuesta,
                                    graficos=[plan.tablero(df, contexto, operaciones, "inventario", marca)])
    if "forecast" in texto or "pronostico" in texto or "por que" in texto:
        return _explicar_forecast(df, contexto, operaciones, base)
    if "mercado" in texto or "competen" in texto:
        return _mercado(df, contexto, operaciones, base)
    return a.RespuestaAsistente(texto=AYUDA)


def _marcas_foco(df, contexto, operaciones, base: plan.Base, texto: str) -> a.RespuestaAsistente:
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
    propuesta = _proponer(df, contexto, operaciones, "Marcas foco y total línea", razon, [op])
    return a.RespuestaAsistente(texto="Preparé la redistribución por marcas.", propuesta=propuesta)


def _evento(df, contexto, operaciones, marca: str | None, texto: str) -> a.RespuestaAsistente:
    mes = next((i + 1 for i, nombre in enumerate(MESES) if nombre in texto), None)
    monto = re.search(r"por\s*" + NUMERO, texto)
    if not marca or not mes or not monto:
        return a.RespuestaAsistente(texto="Indíqueme la marca, el mes y el monto, por ejemplo: «llenado de piscina de Marca B en marzo por 5.000».")
    op = s.RegistrarEvento(tipo="registrar_evento", entidad=marca, mes=mes, nombre="Llenado de piscina", monto=_numero(monto.group(1)))
    razon = f"El llenado suma {_cifra(op.monto)} a la colocación y al inventario de {marca} en {MESES[mes - 1]}, y se refleja en su cobertura."
    propuesta = _proponer(df, contexto, operaciones, f"Llenado de piscina de {marca}", razon, [op])
    return a.RespuestaAsistente(texto="Registré el evento como propuesta.", propuesta=propuesta)


def _crecimiento(serie: pd.Series) -> float | None:
    if len(serie) < 24:
        return None
    return float(serie.iloc[-12:].sum() / serie.iloc[-24:-12].sum() - 1)


def _mercado(df, contexto, operaciones, base: plan.Base) -> a.RespuestaAsistente:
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


def _explicar_forecast(df, contexto, operaciones, base: plan.Base) -> a.RespuestaAsistente:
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
