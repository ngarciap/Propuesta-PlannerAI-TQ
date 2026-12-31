from types import SimpleNamespace

import numpy as np
import pytest

from modules.planeacion import schemas as s
from modules.planeacion import service as plan
from modules.planeacion import viabilidad as v
from tests.modules.conftest import generar_historia

CONTEXTO = s.Contexto(pais="Colombia", linea="Analgésicos", tipo_venta="Comercial", ano=2027)


def evaluar(datos, operaciones=(), **cambios):
    planes = [s.PlanDeContexto(contexto=CONTEXTO, operaciones=list(operaciones))] if operaciones else []
    return v.evaluar(datos, s.SolicitudViabilidad(**{
        "pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": "M1", "marca": "Marca A", "planes": planes, **cambios}))


def componente(e, clave):
    return next(c for c in e.componentes if c.clave == clave)


def fijar(variable, entidad, valores):
    return s.FijarCeldas(tipo="fijar_celdas", variable=variable, mercado=None if variable == "mercado" else "M1", entidad=entidad, valores=valores)


@pytest.mark.parametrize("crecimiento, semaforo", [(0.05, "verde"), (0.07, "amarillo"), (0.09, "rojo"), (0.0, "amarillo"), (-0.02, "rojo")])
def test_cv_20_01_el_crecimiento_se_mide_contra_el_rango_de_los_anteriores(crecimiento, semaforo):
    c = componente(evaluar(generar_historia(crecimiento)), "crecimiento")

    m = c.medidas[0]
    assert (m.valor, m.minimo, m.maximo) == pytest.approx((crecimiento, 0.02, 0.05))
    assert [(d.nombre, round(d.valor, 4)) for d in m.datos] == [
        ("2022", 0.02), ("2023", 0.03), ("2024", 0.05), ("2025", 0.04), ("2026 estimado", 0.04)]
    assert (c.semaforo, m.semaforo) == (semaforo, semaforo)


def test_cv_17_01_el_promedio_descarta_los_atipicos():
    assert v.promedio_sin_atipicos(np.array([1.00, 1.02, 0.98, 1.01, 1.30])) == pytest.approx(1.0025)
    assert v.promedio_sin_atipicos(np.array([1.0, 1.0, 1.0])) == 1
    assert v.promedio_sin_atipicos(np.array([np.nan, 1.0])) is None


@pytest.mark.parametrize("valor, semaforo", [(1.03, "verde"), (0.975, "verde"), (1.08, "amarillo"), (1.09, "rojo"), (0.91, "rojo")])
def test_cv_20_02_el_ritmo_se_mide_contra_el_promedio_sin_atipicos(valor, semaforo):
    m = v._medida_de_ritmo("mercado", "Trimestre 1", valor, list(zip("12345", [1.00, 1.02, 0.98, 1.01, 1.30])))

    assert (m.promedio, m.diferencia) == pytest.approx((1.0025, valor - 1.0025))
    assert m.semaforo == semaforo


def test_el_primer_trimestre_del_primer_ano_no_tiene_ritmo_y_no_entra_al_promedio(datos_historia):
    primero = componente(evaluar(datos_historia), "ritmos").medidas[0]
    assert primero.datos[0].valor is None
    assert (primero.valor, primero.promedio, primero.semaforo) == (pytest.approx(1.05), pytest.approx(1.035), "verde")


def test_cv_16_01_ritmo_del_primer_trimestre_contra_el_cuarto_anterior():
    actual, anterior = np.full(12, 300.0), np.full(12, 1000 / 3)

    assert v.ritmos(actual, anterior) == pytest.approx([0.9, 1, 1, 1])
    assert np.isnan(v.ritmos(actual, None)[0])


def test_cv_20_03_la_mensualizacion_senala_el_mes_que_se_sale_de_la_historia(datos_historia):
    parejo = datos_historia.loc[datos_historia["periodo"] == "2027-03", "mercado_fcst"].iloc[0]
    c = componente(evaluar(datos_historia, [fijar("mercado", "M1", {3: parejo * 1.1})]), "mensualizacion")

    enero, marzo = c.medidas[0], c.medidas[2]
    assert (marzo.valor, marzo.semaforo) == (pytest.approx(1.1 / 12.1, abs=1e-5), "rojo")
    assert (enero.valor, enero.semaforo) == (pytest.approx(1 / 12.1, abs=1e-5), "amarillo")
    assert c.lectura.startswith("Marzo pesa 9,1 %")


def test_rn_159_los_escenarios_se_comparan_sobre_la_misma_base(datos_historia):
    m = componente(evaluar(datos_historia), "escenarios").medidas[0]

    assert (m.valor, m.minimo, m.maximo, m.semaforo) == (pytest.approx(0.05), pytest.approx(0.03), pytest.approx(0.10), "verde")
    assert [d.nombre for d in m.datos] == ["PPTO", "1RA. REV.", "2DA. REV.", "3RA. REV.", "4TA. REV."]


@pytest.mark.parametrize("semaforos, veredicto", [
    (["verde", "verde", "amarillo"], "viable"), (["amarillo", "amarillo"], "con_reservas"), (["rojo", "verde"], "con_reservas"),
    (["rojo", "rojo"], "poco_viable"), ([None, None], None), ([None, "verde"], "viable"),
])
def test_cv_21_01_veredicto(semaforos, veredicto):
    assert v._veredicto([SimpleNamespace(semaforo=x) for x in semaforos]) == veredicto


def test_cv_08_01_las_diferencias_contra_el_forecast_salen_por_mes_y_en_el_ano(datos_historia):
    forecast = datos_historia.loc[datos_historia["periodo"] == "2027-01", "mercado_fcst"].iloc[0]
    e = evaluar(datos_historia, [fijar("mercado", "M1", {1: forecast * 1.3})])

    mercado, participacion = e.forecast[0], e.forecast[1]
    assert [round(x, 4) for x in e.forecast_mensual] == [0.3] + [0] * 11
    assert (mercado.porcentaje, mercado.diferencia) == pytest.approx((0.025, forecast * 0.3))
    assert participacion.diferencia == pytest.approx(0)
    assert "Frente al forecast del año: mercado +2,5 %" in e.conclusion


def test_ind_19_el_plan_se_compara_con_las_mismas_tendencias_de_la_grafica(datos_historia):
    filtros = {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": "M1", "marca": "Marca A"}
    g = plan.grafica(datos_historia, s.SolicitudSoMovil(escenario="PPTO", **filtros))
    del_plan = sum(next(f for f in g.filas if f.grupo == "escenario").mensual[-12:])

    t = evaluar(datos_historia).tendencias

    assert t.corto_plazo == pytest.approx(del_plan / sum(g.tendencia_corta[-12:]) - 1, abs=1e-5)
    assert t.largo_plazo == pytest.approx(del_plan / sum(g.tendencia_larga[-12:]) - 1, abs=1e-5)
    assert t.corto_plazo != t.largo_plazo


def test_rn_158_un_supuesto_se_evalua_sin_tocar_el_plan(datos_historia):
    operaciones = [fijar("participacion", "Marca A", {1: 0.11})]
    solicitud = dict(operaciones=operaciones, participacion=0.18)
    e = evaluar(datos_historia, **solicitud)

    assert e.veredicto == "poco_viable" and "participación supuesta de 18,0 %" in e.conclusion
    assert componente(e, "techo").medidas[0].valor == pytest.approx(0.18)
    assert operaciones == [fijar("participacion", "Marca A", {1: 0.11})]


def test_rn_158_sin_marca_no_hay_techo_y_sin_mercado_no_hay_evaluacion(datos_historia):
    total = evaluar(datos_historia, marca=None)
    vacia = evaluar(datos_historia, marca=None, mercado=None)

    assert "Total TQ" in total.conclusion and "techo" not in [c.clave for c in total.componentes]
    assert (vacia.veredicto, vacia.componentes, vacia.mercados) == (None, [], ["M1"])


def test_sin_historia_dice_que_no_evaluo(datos_plan):
    e = evaluar(datos_plan)

    assert componente(e, "crecimiento").semaforo is None
    assert "Sin datos para evaluar: ritmos trimestrales, crecimiento, mensualización, crecimiento contra escenarios anteriores." in e.conclusion


def test_un_mercado_en_cero_no_rompe_la_evaluacion(datos_historia):
    e = evaluar(datos_historia, [fijar("mercado", "M1", {m: 0 for m in range(1, 13)})])

    assert componente(e, "crecimiento").semaforo is None and "techo" not in [c.clave for c in e.componentes]
    assert e.model_dump_json()
