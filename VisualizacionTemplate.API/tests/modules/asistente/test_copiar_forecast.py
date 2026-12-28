import pytest

from modules.asistente import schemas as a
from modules.asistente import service

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


def responder(datos, mensaje, operaciones=(), **extra):
    contexto = {**CTX, "ano": extra.pop("ano", 2027)}
    return service.responder(datos, a.SolicitudMensaje(contexto=contexto, operaciones=list(operaciones), mensaje=mensaje, **extra))


def fijar(variable, entidad, valores):
    return {"tipo": "fijar_celdas", "variable": variable, "entidad": entidad, "valores": valores}


def copiadas(respuesta):
    return [(o.variable, o.entidad) for o in respuesta.propuesta.operaciones]


@pytest.mark.parametrize("mensaje", ["Copia el forecast", "pasa el forecast a los objetivos", "copiar celdas"])
def test_rn_133_sin_variable_pregunta_cual_y_no_propone(datos_plan, mensaje):
    r = responder(datos_plan, mensaje)

    assert (r.agente, r.tema, r.propuesta) == ("copiar_forecast", "copiar_forecast", None)
    assert "mercado, participación (SOM), evacuación, cobertura o todas" in r.texto


def test_rn_133_la_respuesta_a_la_pregunta_copia_el_forecast_sobre_lo_digitado(datos_plan):
    r = responder(datos_plan, "Mercado", [fijar("mercado", "M1", {1: 5000})], tema="copiar_forecast")

    assert (r.agente, r.tema) == ("copiar_forecast", "copiar_forecast")
    assert copiadas(r) == [("mercado", "M1"), ("mercado", "M2")]
    assert r.propuesta.operaciones[0].valores == {m: 1000.0 for m in range(1, 13)}
    assert r.texto == "Forecast de mercado en M1, M2, meses abiertos de 2027. Queda pendiente hasta «Guardar»."
    impacto = next(i for i in r.propuesta.simulacion.impactos if (i.entidad, i.variable) == ("M1", "mercado"))
    assert (impacto.antes[0], impacto.despues[0]) == (5000, 1000)


def test_rn_133_todas_fija_mercado_evacuacion_y_cobertura_del_mercado_en_pantalla(datos_plan):
    r = responder(datos_plan, "todas", [fijar("participacion", "Marca A", {1: 0.5})], tema="copiar_forecast", mercado="M1")

    assert copiadas(r) == [("mercado", "M1"), ("evacuacion", "Marca A"), ("evacuacion", "Marca B"), ("cobertura", "Marca A"), ("cobertura", "Marca B")]
    participacion = next(i for i in r.propuesta.simulacion.impactos if (i.entidad, i.variable) == ("Marca A", "participacion"))
    assert participacion.despues[0] == pytest.approx(0.10)


@pytest.mark.parametrize("variable, valor", [("participación", 0.10), ("evacuación", 100.0), ("cobertura", 1.0)])
def test_rn_133_con_la_variable_en_el_mensaje_no_pregunta(datos_plan, variable, valor):
    r = responder(datos_plan, f"Copia el forecast de {variable}", mercado="M1")

    assert r.propuesta.operaciones[0].valores == pytest.approx({m: valor for m in range(1, 13)})


def test_rn_133_participacion_y_evacuacion_sin_mercado_pide_elegir(datos_plan):
    r = responder(datos_plan, "participación y evacuación", tema="copiar_forecast")

    assert (r.tema, r.propuesta) == ("copiar_forecast", None)


def test_rn_133_solo_copia_los_meses_abiertos(datos_plan):
    r = responder(datos_plan, "copia el forecast de mercado", ano=2026)

    assert set(r.propuesta.operaciones[0].valores) == {11, 12}


def test_rn_133_sin_cambios_avisa_que_solo_quedan_fijadas(datos_plan):
    r = responder(datos_plan, "copia el forecast de mercado")

    assert r.propuesta.simulacion.valida
    assert "solo quedan fijadas" in r.texto


def test_rn_133_un_total_fijado_que_lo_impide_se_explica(datos_plan):
    total = {"tipo": "fijar_restriccion", "variable": "mercado", "entidad": "M1", "periodo": "ano", "valor": 20000}

    r = responder(datos_plan, "copia el forecast de mercado", [total])

    assert not r.propuesta.simulacion.valida
    assert r.texto.startswith("No se puede copiar el forecast: Mercado de M1")


def test_rn_133_otra_peticion_con_el_tema_abierto_va_a_su_agente(datos_plan):
    r = responder(datos_plan, "¿Cómo está el mercado y la competencia?", tema="copiar_forecast")

    assert (r.agente, r.tema) == ("mercado", None)


@pytest.mark.parametrize("mensaje", ["también el SOM", "ahora la participación", "Copia el forecast del SOM"])
def test_rn_133_despues_de_copiar_sigue_el_tema_y_som_es_participacion(datos_plan, mensaje):
    primera = responder(datos_plan, "copia el forecast de mercado", mercado="M2")

    r = responder(datos_plan, mensaje, primera.propuesta.operaciones, mercado="M2", tema=primera.tema)

    assert copiadas(r) == [("participacion", "Marca C")]


def test_rn_133_un_agradecimiento_no_cierra_el_tema(datos_plan):
    assert responder(datos_plan, "gracias", tema="copiar_forecast").tema == "copiar_forecast"


def test_rn_133_sin_tema_abierto_una_variable_suelta_no_copia(datos_plan):
    assert responder(datos_plan, "también el SOM").agente == "participacion"


def test_som_es_participacion_para_los_demas_agentes(datos_plan):
    r = responder(datos_plan, "Fija el SOM de Marca A en 18 %")

    assert (r.agente, r.propuesta.operaciones[0].variable) == ("participacion", "participacion")
