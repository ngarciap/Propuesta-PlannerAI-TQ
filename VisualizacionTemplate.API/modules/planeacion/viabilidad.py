import numpy as np
import pandas as pd

from modules.planeacion import schemas as s
from modules.planeacion import service as plan

MARGEN_PARTICIPACION = 0.01
CERCA_DEL_PROMEDIO = 0.03
MARGENES = {"ritmos": 0.05, "crecimiento": 0.03, "mensualizacion": 0.005, "escenarios": 0.03}
TITULOS = {
    "ritmos": "Ritmos trimestrales", "crecimiento": "Crecimiento", "mensualizacion": "Mensualización",
    "escenarios": "Crecimiento contra escenarios anteriores", "techo": "Techo de participación",
}
VEREDICTOS = {"viable": "es viable", "con_reservas": "es viable con reservas", "poco_viable": "es poco viable"}
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
GRAVEDAD = ["verde", "amarillo", "rojo"]
SIN_MERCADO = "Filtre un mercado para evaluar la viabilidad de su plan."
Columnas = dict[str, np.ndarray]


def pct(valor: float) -> str:
    return f"{valor * 100:.1f} %".replace(".", ",")


def _con_signo(valor: float) -> str:
    # Sumar 0 evita «-0,0».
    return f"{round(valor * 100, 1) + 0:+.1f}".replace(".", ",")


def puntos(valor: float) -> str:
    return f"{_con_signo(valor)} pp"


def viabilidad(base: plan.Base, mercado: str, marca: str, propuesta: float) -> s.Viabilidad:
    datos = base.datos.dropna(subset=["mercado_real"])
    cuota = datos.assign(cuota=datos["evacuacion_real"] / datos["mercado_real"])
    cuota = cuota[cuota["mercado"] == mercado]
    maximo = float(cuota.loc[cuota["marca"] == marca, "cuota"].max())
    competidores = cuota[~cuota["es_tq"]]
    periodos = sorted(competidores["periodo"].unique())[-plan.VENTANA_ESTACIONALIDAD:]
    ganancia = 0.0
    if periodos:
        serie = competidores.pivot_table(index="marca", columns="periodo", values="cuota", aggfunc="first")[periodos]
        ganancia = float(np.clip(serie.iloc[:, -1] - serie.iloc[:, 0], 0, None).sum())
    techo = maximo - ganancia
    return s.Viabilidad(semaforo=semaforo(propuesta, None, techo, MARGEN_PARTICIPACION), propuesta=propuesta, techo=techo,
                        maximo_historico=maximo, ganancia_competidores=ganancia)


def texto_viabilidad(v: s.Viabilidad, marca: str) -> str:
    lectura = {"verde": "luce alcanzable", "amarillo": "es exigente", "rojo": "luce poco alcanzable"}[v.semaforo]
    return (f"La participación de {pct(v.propuesta)} para {marca} {lectura}: su máximo histórico es {pct(v.maximo_historico)} "
            f"y los competidores que crecen ganaron {puntos(v.ganancia_competidores)} en el último año, así que el techo estimado "
            f"es {pct(v.techo)}.")


def _exceso(valor: float, minimo: float | None, maximo: float) -> float:
    return max(0.0, valor - maximo, 0.0 if minimo is None else minimo - valor)


def semaforo(valor: float, minimo: float | None, maximo: float, margen: float) -> s.Semaforo:
    exceso = _exceso(valor, minimo, maximo)
    return "verde" if exceso <= plan.TOLERANCIA else "amarillo" if exceso <= margen + plan.TOLERANCIA else "rojo"


def ritmos(valores: np.ndarray, anterior: np.ndarray | None) -> np.ndarray:
    trimestres = valores.reshape(4, 3).sum(axis=1)
    t4_previo = np.nan if anterior is None else anterior[-3:].sum()
    return plan._dividir(trimestres, np.concatenate([[t4_previo], trimestres[:-1]]))


def promedio_sin_atipicos(valores: np.ndarray) -> float | None:
    v = valores[np.isfinite(valores)]
    return None if len(v) < 2 else float(v[np.abs(v - v.mean()) <= v.std(ddof=1) + plan.TOLERANCIA].mean())


def _extremos(valores: np.ndarray, minimos: int = 2) -> tuple[float, float] | None:
    v = valores[np.isfinite(valores)]
    return None if len(v) < minimos else (v.min(), v.max())


def _crecimiento(actual: np.ndarray, previo: np.ndarray) -> float:
    a, p = actual.sum(), previo.sum()
    return a / p - 1 if a > 0 and p > 0 else np.nan


def _medida(componente: str, variable: s.VariableEvaluada, nombre: str, valor: float, rango: tuple[float, float] | None,
            datos: list[tuple[str, float]]) -> s.Medida:
    evaluable = rango is not None and np.isfinite(valor)
    return s.Medida(
        variable=variable, nombre=nombre, valor=plan._escalar(valor), minimo=plan._escalar(rango[0]) if rango else None,
        maximo=plan._escalar(rango[1]) if rango else None, datos=[s.Dato(nombre=n, valor=plan._escalar(v)) for n, v in datos],
        semaforo=semaforo(valor, *rango, MARGENES[componente]) if evaluable else None,
    )


def _medida_de_ritmo(variable: s.VariableEvaluada, nombre: str, valor: float, datos: list[tuple[str, float]]) -> s.Medida:
    promedio = promedio_sin_atipicos(np.array([v for _, v in datos]))
    cerca = None if promedio is None else (promedio - CERCA_DEL_PROMEDIO, promedio + CERCA_DEL_PROMEDIO)
    medida = _medida("ritmos", variable, nombre, valor, cerca, datos)
    return medida if promedio is None else medida.model_copy(update={"promedio": plan._escalar(promedio), "diferencia": plan._escalar(valor - promedio)})


def _medidas(variable: s.VariableEvaluada, c: Columnas, ano: int, revision: int) -> dict[str, list[s.Medida]]:
    nueva, en_curso = c["nueva_1"], c["nueva_0"]
    historia = [(str(ano - k), c[f"real_{k}"], c.get(f"real_{k + 1}")) for k in range(plan.ANOS_HISTORIA, 0, -1)]
    de_ritmos = np.array([ritmos(valores, anterior) for _, valores, anterior in historia])
    crecimientos = [(a, _crecimiento(valores, anterior)) for a, valores, anterior in historia if anterior is not None]
    pesos = np.array([valores / valores.sum() if valores.sum() > 0 else np.full(plan.N_MESES, np.nan) for _, valores, _ in historia])
    escenarios = [("PPTO", _crecimiento(c["ppto_1"], en_curso))] + [
        (f"{plan.ORDINALES[n - 1]}. REV.", _crecimiento(c[f"aprox{n}"], en_curso)) for n in range(1, revision + 1)]
    crecimiento = _crecimiento(nueva, en_curso)
    del_plan = nueva / nueva.sum() if nueva.sum() > 0 else np.full(plan.N_MESES, np.nan)

    def por_ano(tabla: np.ndarray, i: int) -> list[tuple[str, float]]:
        return [(a, tabla[k, i]) for k, (a, _, _) in enumerate(historia)]

    def valores_de(datos: list[tuple[str, float]]) -> np.ndarray:
        return np.array([v for _, v in datos])

    return {
        "ritmos": [_medida_de_ritmo(variable, f"Trimestre {q + 1}", r, por_ano(de_ritmos, q)) for q, r in enumerate(ritmos(nueva, en_curso))],
        "crecimiento": [_medida("crecimiento", variable, "Año", crecimiento, _extremos(valores_de(crecimientos)),
                                [*crecimientos, (f"{ano} estimado", _crecimiento(en_curso, c["real_1"]))])],
        "mensualizacion": [_medida("mensualizacion", variable, MESES[m].capitalize(), del_plan[m], _extremos(pesos[:, m]), por_ano(pesos, m))
                           for m in range(plan.N_MESES)],
        "escenarios": [_medida("escenarios", variable, "Año", crecimiento, _extremos(valores_de(escenarios), 1), escenarios)],
    }


def _peor(semaforos: list[s.Semaforo | None]) -> s.Semaforo | None:
    return max((x for x in semaforos if x), key=GRAVEDAD.index, default=None)


def _lectura(clave: str, medidas: list[s.Medida]) -> str:
    evaluadas = [m for m in medidas if m.semaforo]
    if not evaluadas:
        return "No hay historia suficiente para evaluarlo." if clave != "escenarios" else "No hay cifras de escenarios anteriores."
    m = max(evaluadas, key=lambda x: (GRAVEDAD.index(x.semaforo), _exceso(x.valor, x.minimo, x.maximo)))
    entre = f"{pct(m.minimo)} y {pct(m.maximo)}"
    if m.semaforo == "verde":
        return {
            "ritmos": "El ritmo de cada trimestre está cerca de su promedio de 5 años sin atípicos.",
            "crecimiento": "El crecimiento está dentro de los que ya se han visto.",
            "mensualizacion": "El peso de cada mes en el año está dentro de su rango histórico.",
            "escenarios": "El crecimiento está dentro de lo que proponían los escenarios anteriores.",
        }[clave]
    variable = {"mercado": "el mercado", "evacuacion": "la evacuación"}[m.variable]
    de = {"mercado": "del mercado", "evacuacion": "de la evacuación"}[m.variable]
    frase = {
        "ritmos": f"El ritmo del {m.nombre.lower()} {de} es {pct(m.valor)} y su promedio de 5 años sin atípicos es {pct(m.promedio or 0)}.",
        "crecimiento": f"{variable.capitalize()} crece {pct(m.valor)} y en los años anteriores estuvo entre {entre}.",
        "mensualizacion": f"{m.nombre} pesa {pct(m.valor)} del año {'en ' + variable} y en la historia estuvo entre {entre}.",
        "escenarios": f"{variable.capitalize()} crece {pct(m.valor)} y los escenarios anteriores proponían "
                      + (f"{pct(m.minimo)}." if m.minimo == m.maximo else f"entre {entre}."),
    }[clave]
    otras = sum(x.semaforo != "verde" for x in evaluadas) - 1
    return frase + ("" if not otras else " Otra medida también está fuera de su rango." if otras == 1 else f" Otras {otras} medidas también están fuera de su rango.")


def _componente(clave: str, medidas: list[s.Medida]) -> s.Componente:
    return s.Componente(clave=clave, titulo=TITULOS[clave], semaforo=_peor([m.semaforo for m in medidas]), lectura=_lectura(clave, medidas),
                        margen=MARGENES[clave], medidas=medidas)


def _componente_techo(v: s.Viabilidad, marca: str) -> s.Componente:
    return s.Componente(
        clave="techo", titulo=TITULOS["techo"], semaforo=v.semaforo, lectura=texto_viabilidad(v, marca), margen=MARGEN_PARTICIPACION,
        medidas=[s.Medida(variable="participacion", nombre="Año", valor=v.propuesta, maximo=v.techo, semaforo=v.semaforo, datos=[
            s.Dato(nombre="Máximo histórico", valor=v.maximo_historico), s.Dato(nombre="Ganancia de competidores", valor=v.ganancia_competidores)])],
    )


def _contra_forecast(base: plan.Base, res: plan.Resultado, mercado: str, marca: str | None) -> tuple[list[s.BrechaForecast], list[float | None]]:
    i = base.mercados.index(mercado)
    propias = [b for b, m in enumerate(base.marcas) if m.mercado == mercado and marca in (None, m.marca)]
    del_plan = (res.merc[i], res.evac[propias].sum(axis=0), res.coloc[propias].sum(axis=0))
    forecast = (base.merc_fcst[i], base.evac_fcst[propias].sum(axis=0), base.coloc_fcst[propias].sum(axis=0))

    def totales(series: tuple[np.ndarray, ...]) -> dict[str, float]:
        merc, evac, coloc = (float(x.sum()) for x in series)
        return {"mercado": merc, "participacion": float(plan._dividir(evac, merc)), "evacuacion": evac,
                "cobertura": float(plan._dividir(coloc, evac)), "colocacion": coloc}

    a, b = totales(del_plan), totales(forecast)
    brechas = [s.BrechaForecast(variable=v, diferencia=plan._escalar(a[v] - b[v]), porcentaje=plan._escalar(plan._dividir(a[v] - b[v], b[v])))
               for v in a]
    return brechas, plan._lista(plan._dividir(del_plan[0] - forecast[0], forecast[0]))


def _contra_tendencia(c: Columnas) -> s.ContraTendencia:
    reales = np.concatenate([*(c[f"real_{k}"] for k in range(plan.ANOS_HISTORIA, 0, -1)), c["real"], np.full(plan.N_MESES, np.nan)])

    def contra(ultimos: int) -> float | None:
        tendencia = plan._tendencia(reales, ultimos)[-plan.N_MESES:].sum()
        return plan._escalar(c["nueva_1"].sum() / tendencia - 1) if tendencia > 0 else None

    return s.ContraTendencia(corto_plazo=contra(plan.MESES_TENDENCIA_CORTA), largo_plazo=contra(plan.MESES_TENDENCIA_LARGA))


def _frase_forecast(filas: list[s.BrechaForecast]) -> str:
    partes = []
    for f in filas:
        if f.porcentaje is None or f.variable == "cobertura":
            continue
        nombre = {"mercado": "mercado", "participacion": "participación", "evacuacion": "evacuación", "colocacion": "colocación"}[f.variable]
        partes.append(f"{nombre} {puntos(f.diferencia) if f.variable == 'participacion' else f'{_con_signo(f.porcentaje)} %'}")
    return f"Frente al forecast del año: {', '.join(partes)}." if partes else "No hay forecast del año para comparar."


def _veredicto(componentes: list[s.Componente]) -> s.Veredicto | None:
    rojos, amarillos = (sum(c.semaforo == x for c in componentes) for x in ("rojo", "amarillo"))
    if not any(c.semaforo for c in componentes):
        return None
    return "poco_viable" if rojos >= 2 else "con_reservas" if rojos or amarillos >= 2 else "viable"


def _conclusion(veredicto: s.Veredicto | None, sujeto: str, componentes: list[s.Componente], forecast: list[s.BrechaForecast]) -> str:
    fuera = sorted((c for c in componentes if c.semaforo in ("amarillo", "rojo")), key=lambda c: -GRAVEDAD.index(c.semaforo))
    en_rango = [c.titulo.lower() for c in componentes if c.semaforo == "verde" and c.clave != "techo"]
    sin_datos = [c.titulo.lower() for c in componentes if c.semaforo is None]
    return " ".join([
        f"{sujeto} {VEREDICTOS[veredicto]}." if veredicto else f"{sujeto} no se puede evaluar: falta historia.",
        *(c.lectura for c in fuera),
        *([f"Consistente con la historia en: {', '.join(en_rango)}."] if en_rango else []),
        *(c.lectura for c in componentes if c.clave == "techo" and c not in fuera),
        *([f"Sin datos para evaluar: {', '.join(sin_datos)}."] if sin_datos and veredicto else []),
        _frase_forecast(forecast),
    ])


def _con_supuesto(sol: s.SolicitudViabilidad, contexto: s.Contexto) -> list[s.PlanDeContexto]:
    if sol.participacion is None or sol.marca is None:
        return sol.planes
    supuesto = s.FijarCeldas(tipo="fijar_celdas", variable="participacion", mercado=sol.mercado, entidad=sol.marca,
                             valores={m: sol.participacion for m in range(1, plan.N_MESES + 1)})
    propias = next((p.operaciones for p in sol.planes if p.contexto == contexto), [])
    return [*(p for p in sol.planes if p.contexto != contexto), s.PlanDeContexto(contexto=contexto, operaciones=[*propias, supuesto])]


def evaluar(df: pd.DataFrame, sol: s.SolicitudViabilidad) -> s.EvaluacionViabilidad:
    f = plan._filtrar(df, sol)
    comunes = dict(ano=f.ano, mes_corte=f.corte, linea_del_mercado=f.linea_del_mercado, mercados=f.mercados, marcas=f.marcas)
    if sol.mercado is None:
        return s.EvaluacionViabilidad(**comunes, conclusion=SIN_MERCADO)
    if f.linea_del_mercado is None:
        return s.EvaluacionViabilidad(**comunes, conclusion=f"{sol.mercado} está en varias líneas: elija la línea para evaluar la viabilidad de su plan.")
    contexto = s.Contexto(pais=sol.pais, linea=f.linea_del_mercado, tipo_venta=sol.tipo_venta, ano=f.ano + 1)
    planes = _con_supuesto(sol, contexto)
    informe = plan.so_movil(df, sol.model_copy(update={"planes": planes}))
    del_mercado, de_evacuacion = ({c.clave: np.array(c.valores, dtype=float) for c in columnas if c.tipo == "cifra"}
                                  for columnas in (informe.columnas, informe.evacuacion))
    medidas = [_medidas("mercado", del_mercado, f.ano, f.revision_visible)]
    if f.marcas:
        medidas.append(_medidas("evacuacion", de_evacuacion, f.ano, f.revision_visible))
    componentes = [_componente(clave, [x for por_variable in medidas for x in por_variable[clave]]) for clave in MARGENES]
    base, res = plan.calcular(df, contexto, next((p.operaciones for p in planes if p.contexto == contexto), []))
    techo = None
    participacion = float(plan._dividir(de_evacuacion["nueva_1"].sum(), del_mercado["nueva_1"].sum()))
    if sol.marca is not None and np.isfinite(participacion):
        techo = viabilidad(base, sol.mercado, sol.marca, participacion)
        componentes.append(_componente_techo(techo, sol.marca))
    forecast, forecast_mensual = _contra_forecast(base, res, sol.mercado, sol.marca)
    veredicto = _veredicto(componentes)
    sujeto = f"El plan {f.ano + 1} de {sol.marca or 'Total TQ'} en {sol.mercado}"
    if planes is not sol.planes:
        sujeto += f", con una participación supuesta de {pct(sol.participacion)},"
    return s.EvaluacionViabilidad(**comunes, veredicto=veredicto, conclusion=_conclusion(veredicto, sujeto, componentes, forecast),
                                  componentes=componentes, forecast=forecast, forecast_mensual=forecast_mensual,
                                  tendencias=_contra_tendencia(del_mercado), techo=techo)
