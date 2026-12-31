import pytest

from modules.asistente import herramientas as h
from modules.planeacion import service as plan
from modules.planeacion.schemas import Contexto

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


@pytest.mark.parametrize("propuesta, semaforo", [(0.155, "verde"), (0.168, "amarillo"), (0.175, "rojo")])
def test_cv_13_01_semaforo_de_viabilidad(datos_plan, propuesta, semaforo):
    base = plan.construir_base(datos_plan, Contexto(**CTX))

    v = h.viabilidad(base, "M1", "Marca A", propuesta)

    assert v.maximo_historico == pytest.approx(0.18)
    assert v.ganancia_competidores == pytest.approx(0.02)
    assert v.techo == pytest.approx(0.16)
    assert v.semaforo == semaforo


def test_rn_33_las_cifras_del_mercado_salen_de_los_datos(conversar):
    r, _ = conversar("¿Cómo está el mercado y la competencia?", analista=[("consultar_mercado", {}), ("analizar_competidores", {})])

    assert "Comp X" in r.texto and "+2,0 pp" in r.texto
    assert [g.vista for g in r.graficos] == ["mercado", "competidores"]
    assert r.propuesta is None


def test_sin_competidores_en_el_mercado_que_se_ve_lo_dice(conversar):
    r, _ = conversar("¿Cómo está la competencia?", analista=[("analizar_competidores", {})], mercado="M2")

    assert r.texto == "No hay competidores registrados en el plan que se ve."


def test_explica_el_forecast_con_un_grafico_plan_vs_forecast(conversar):
    r, _ = conversar("¿por qué el forecast da eso?", analista=[("explicar_forecast", {})])

    assert "estacionalidad" in r.texto and r.graficos[0].vista == "plan_vs_forecast"


@pytest.mark.parametrize("parametros, valor", [({"participacion_pct": 17.5}, 0.175), ({}, 0.10)])
def test_rn_57_evalua_la_participacion_dicha_o_la_del_plan(conversar, parametros, valor):
    r, _ = conversar("¿es viable Marca A?", analista=[("evaluar_viabilidad", {"marca": "Marca A", **parametros})])

    assert r.viabilidad.propuesta == pytest.approx(valor)
    assert "techo estimado es 16,0 %" in r.texto


def test_rn_52_la_cobertura_sugerida_explica_su_origen_y_no_cambia_el_plan(conversar):
    r, _ = conversar("sugiere la cobertura de Marca A", analista=[("calcular_cobertura_historica", {"marca": "Marca A"})])

    assert "últimos 6 meses de Marca A es 1,00" in r.texto
    assert (r.propuesta, r.graficos[0].vista) == (None, "inventario")


def test_un_mercado_puesto_como_linea_no_se_toma_por_otro_filtro(conversar):
    r, _ = conversar("¿por qué el forecast da eso?", analista=[("explicar_forecast", {"linea": "M1"})])

    assert "estacionalidad" in r.texto
