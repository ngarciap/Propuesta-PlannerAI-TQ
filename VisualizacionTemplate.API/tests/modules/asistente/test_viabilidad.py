import pytest

FILTROS = {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": "M1", "marca": "Marca A", "escenario": "PPTO"}


@pytest.fixture
def evaluar(conversar, datos_historia):
    def _evaluar(mensaje="evalúa la viabilidad", planificador=None, datos=None, pantalla=None, **pedido):
        r, _ = conversar(mensaje, analista=[("evaluar_viabilidad", pedido)], planificador=planificador,
                         datos=datos_historia if datos is None else datos, **({"mercado": "M1", "marca": "Marca A"} if pantalla is None else pantalla))
        return r

    return _evaluar


def test_rn_157_evaluar_la_viabilidad_da_el_veredicto_y_lleva_a_la_pantalla(evaluar):
    r = evaluar()

    assert r.veredicto == "viable" and r.texto.startswith("El plan 2027 de Marca A en M1 es viable.")
    assert (r.navegacion.pantalla, r.navegacion.filtros) == ("/viabilidad", FILTROS)
    assert r.evaluacion == r.navegacion and r.propuesta is None


def test_rn_158_una_participacion_dicha_viaja_como_supuesto(evaluar):
    r = evaluar("¿es viable 18 % para Marca A?", marca="Marca A", participacion_pct=18)

    assert r.navegacion.pantalla == "/viabilidad?marca=Marca+A&participacion=18.0"
    assert r.viabilidad.propuesta == pytest.approx(0.18)


def test_rn_158_sin_marca_filtrada_evalua_el_total_tq_y_sin_mercado_lo_pregunta(evaluar, datos_plan):
    assert "Total TQ en M1" in evaluar(pantalla={"mercado": "M1"}).texto

    r = evaluar(datos=datos_plan, pantalla={})
    assert "¿En qué mercado?" in r.texto and (r.pregunta, r.navegacion) == ("analista", None)


def test_el_modelo_no_impone_una_marca_que_el_planner_no_nombro(evaluar, datos_plan):
    assert "de Marca A en M1" in evaluar(datos=datos_plan, marca="Marca B").texto
    assert "de Marca B en M1" in evaluar("evalúa la viabilidad de Marca B", datos=datos_plan, marca="Marca B").texto


def test_si_el_mensaje_tambien_cambia_el_plan_se_evalua_con_el_cambio(evaluar):
    cambio = ("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "cada_mes": 18})
    r = evaluar("pon Marca A en 18 % y evalúa la viabilidad", planificador=[cambio])

    assert (r.veredicto, r.viabilidad.propuesta) == ("poco_viable", pytest.approx(0.18))
    assert r.propuesta.simulacion.valida and r.navegacion.pantalla == "/viabilidad"


def test_un_supuesto_que_contradice_el_plan_se_explica(evaluar, datos_plan):
    r = evaluar("¿es viable 95 % para Marca A?", datos=datos_plan, marca="Marca A", participacion_pct=95)

    assert "suman" in r.texto and r.navegacion is None


def test_rn_157_solo_evalua_el_plan_del_ano_siguiente(evaluar):
    r = evaluar(pantalla={"mercado": "M1", "contexto": {"ano": 2026}})

    assert "sobre el plan de 2027" in r.texto and r.navegacion is None


def test_rn_57_fijar_una_participacion_ofrece_la_evaluacion_sin_abrirla(conversar, datos_historia):
    r, _ = conversar("Marca A en 18 %", datos=datos_historia, mercado="M1",
                     planificador=[("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "cada_mes": 18})])

    assert (r.evaluacion.pantalla, r.navegacion, r.veredicto) == ("/viabilidad", None, None)
