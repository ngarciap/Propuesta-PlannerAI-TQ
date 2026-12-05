import pytest

from modules.asistente import schemas as a
from modules.asistente import service
from modules.planeacion import service as plan
from modules.planeacion.schemas import Contexto

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


def responder(datos, mensaje, operaciones=()):
    return service.responder(datos, a.SolicitudMensaje(contexto=CTX, operaciones=list(operaciones), mensaje=mensaje))


@pytest.mark.parametrize("propuesta, semaforo", [(0.155, "verde"), (0.168, "amarillo"), (0.175, "rojo")])
def test_cv_13_01_semaforo_de_viabilidad(datos_plan, propuesta, semaforo):
    base = plan.construir_base(datos_plan, Contexto(**CTX))

    v = service.viabilidad(base, "Marca A", propuesta)

    assert v.maximo_historico == pytest.approx(0.18)
    assert v.ganancia_competidores == pytest.approx(0.02)
    assert v.techo == pytest.approx(0.16)
    assert v.semaforo == semaforo


def test_rn_32_fijar_participacion_llega_como_propuesta_simulada_sin_escribir(datos_plan):
    r = responder(datos_plan, "Fija la participación de Marca A en 18 %")

    assert r.propuesta.operaciones[0].valor == pytest.approx(0.18)
    assert r.propuesta.simulacion.valida
    assert r.viabilidad.semaforo == "rojo"


def test_rn_53_marcas_foco_por_instruccion(datos_plan):
    r = responder(datos_plan, "Marcas foco: Marca A en 2.000, total línea 5.000, el resto por peso histórico")

    op = r.propuesta.operaciones[0]
    assert (op.focos, op.total_linea, op.metodo) == ({"Marca A": 2000}, 5000, "peso_historico")


def test_rn_70_llenado_de_piscina_por_instruccion(datos_plan):
    r = responder(datos_plan, "llenado de piscina de Marca B en marzo por 5.000")

    op = r.propuesta.operaciones[0]
    assert (op.entidad, op.mes, op.monto) == ("Marca B", 3, 5000)


def test_una_propuesta_contradictoria_se_presenta_invalida(datos_plan):
    r = responder(datos_plan, "marcas foco: Marca A en 9.000, total línea 5.000")

    assert not r.propuesta.simulacion.valida


def test_rn_33_las_cifras_del_mercado_salen_de_los_datos(datos_plan):
    r = responder(datos_plan, "¿Cómo está el mercado y la competencia?")

    assert "Comp X" in r.texto and "+2,0 pp" in r.texto
    assert [g.vista for g in r.graficos] == ["mercado", "competidores"]


def test_explica_el_forecast_con_un_grafico_plan_vs_forecast(datos_plan):
    r = responder(datos_plan, "¿por qué el forecast da eso?")

    assert "estacionalidad" in r.texto
    assert r.graficos[0].vista == "plan_vs_forecast"


def test_la_cobertura_ya_historica_no_genera_propuesta(datos_plan):
    r = responder(datos_plan, "sugiere la cobertura de Marca A")

    assert r.propuesta is None
    assert "ya es la histórica" in r.texto


def test_la_cobertura_ajustada_propone_volver_a_la_historica(datos_plan):
    ajuste = [{"tipo": "fijar_celdas", "variable": "cobertura", "entidad": "Marca A", "valores": {"1": 1.4}}]

    r = responder(datos_plan, "sugiere la cobertura de Marca A", ajuste)

    assert r.propuesta.operaciones[0].valor == pytest.approx(1.0)
    assert r.graficos[0].vista == "inventario"


@pytest.mark.parametrize("mensaje", ["hola", "fija la participación", "marcas foco sin cifras", "llenado de piscina"])
def test_un_mensaje_incompleto_pide_lo_que_falta_sin_proponer(datos_plan, mensaje):
    r = responder(datos_plan, mensaje)

    assert r.propuesta is None
    assert r.texto
