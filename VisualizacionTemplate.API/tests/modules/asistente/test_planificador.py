import pytest

from modules.asistente import herramientas as h


def fijar(variable, entidad, valores):
    return {"tipo": "fijar_celdas", "variable": variable, "mercado": None if variable == "mercado" else "M1", "entidad": entidad, "valores": valores}


@pytest.fixture
def copiar(conversar):
    def _copiar(mensaje, operaciones=(), mercado=None, ano=2027, **pedido):
        return conversar(mensaje, planificador=[("copiar_forecast", pedido)], operaciones=list(operaciones), mercado=mercado, contexto={"ano": ano})[0]

    return _copiar


def copiadas(respuesta):
    return [(o.variable, o.entidad) for o in respuesta.propuesta.operaciones]


@pytest.mark.parametrize("pedido", [{}, {"todas": True}])
def test_rn_133_sin_variable_pregunta_cual_aunque_el_modelo_suponga_todas(copiar, pedido):
    r = copiar("Copia el forecast", **pedido)

    assert (r.propuesta, r.texto) == (None, "¿Qué variable: mercado, participación (SOM), evacuación, cobertura o todas?")


def test_rn_133_copia_el_forecast_sobre_lo_digitado(copiar):
    r = copiar("Mercado", [fijar("mercado", "M1", {1: 5000})], variables=["mercado"])

    assert copiadas(r) == [("mercado", "M1"), ("mercado", "M2")]
    assert r.propuesta.operaciones[0].valores == {m: 1000.0 for m in range(1, 13)}
    assert r.texto == "Forecast de mercado en M1, M2, meses abiertos de 2027. Queda pendiente hasta «Guardar»."
    impacto = next(i for i in r.propuesta.simulacion.impactos if (i.entidad, i.variable) == ("M1", "mercado"))
    assert (impacto.antes[0], impacto.despues[0]) == (5000, 1000)


def test_rn_133_todas_fija_mercado_evacuacion_y_cobertura_del_mercado_en_pantalla(copiar):
    r = copiar("todas", [fijar("participacion", "Marca A", {1: 0.5})], mercado="M1", todas=True)

    assert copiadas(r) == [("mercado", "M1"), ("evacuacion", "Marca A"), ("evacuacion", "Marca B"), ("cobertura", "Marca A"), ("cobertura", "Marca B")]
    participacion = next(i for i in r.propuesta.simulacion.impactos if (i.entidad, i.variable) == ("Marca A", "participacion"))
    assert participacion.despues[0] == pytest.approx(0.10)


@pytest.mark.parametrize("variable, valor", [("participacion", 0.10), ("evacuacion", 100.0), ("cobertura", 1.0)])
def test_rn_133_cada_variable_copia_su_forecast(copiar, variable, valor):
    r = copiar("copia el forecast", mercado="M1", variables=[variable])

    assert r.propuesta.operaciones[0].valores == pytest.approx({m: valor for m in range(1, 13)})


def test_rn_133_participacion_y_evacuacion_sin_mercado_pide_elegir(copiar):
    r = copiar("participación y evacuación", variables=["participacion", "evacuacion"])

    assert r.propuesta is None and "¿Cuál copio?" in r.texto


def test_rn_133_limita_la_copia_a_la_marca_y_los_meses_que_nombra_el_planner(copiar):
    r = copiar("copia el forecast de evacuación de Marca B en marzo", variables=["evacuacion"], marca="Marca B", meses=[3])

    assert copiadas(r) == [("evacuacion", "Marca B")] and set(r.propuesta.operaciones[0].valores) == {3}
    assert r.texto.startswith("Forecast de evacuación en Marca B, marzo de 2027.")


def test_rn_133_una_marca_que_el_planner_no_nombro_no_limita_la_copia(copiar):
    r = copiar("copia el forecast de evacuación", variables=["evacuacion"], marca="Marca A", mercado="M1")

    assert copiadas(r) == [("evacuacion", "Marca A"), ("evacuacion", "Marca B")]


def test_rn_133_solo_copia_los_meses_abiertos(copiar):
    assert set(copiar("mercado", ano=2026, variables=["mercado"]).propuesta.operaciones[0].valores) == {11, 12}
    assert "están cerrados o vacíos" in copiar("mercado en enero", ano=2026, variables=["mercado"], meses=[1]).texto


def test_rn_133_sin_cambios_avisa_que_solo_quedan_fijadas(copiar):
    r = copiar("copia el forecast de mercado", variables=["mercado"])

    assert r.propuesta.simulacion.valida and "solo quedan fijadas" in r.texto


def test_rn_133_un_total_fijado_que_lo_impide_se_explica(copiar):
    total = {"tipo": "fijar_restriccion", "variable": "mercado", "entidad": "M1", "periodo": "ano", "valor": 20000}

    r = copiar("copia el forecast de mercado", [total], variables=["mercado"])

    assert not r.propuesta.simulacion.valida
    assert r.texto.startswith("No se pudo aplicar: Mercado de M1")


def test_rn_53_marcas_foco_por_instruccion(conversar):
    r, _ = conversar("Marcas foco: Marca A en 2.000, total línea 5.000, el resto por peso histórico",
                     planificador=[("redistribuir_marcas", {"focos": [{"marca": "Marca A", "cifra": 2000}], "total_linea": 5000})])

    op = r.propuesta.operaciones[0]
    assert ([f.model_dump() for f in op.focos], op.total_linea, op.metodo, op.periodo) == ([{"mercado": "M1", "marca": "Marca A", "cifra": 2000}], 5000, "peso_historico", "ano")


def test_una_propuesta_contradictoria_no_se_aplica_y_dice_por_que(conversar):
    r, _ = conversar("marcas foco: Marca A en 9.000, total línea 5.000",
                     planificador=[("redistribuir_marcas", {"focos": [{"marca": "Marca A", "cifra": 9000}], "total_linea": 5000})])

    assert not r.propuesta.simulacion.valida and r.texto.startswith("No se pudo aplicar:")


def test_rn_70_llenado_de_piscina_por_instruccion(conversar):
    r, _ = conversar("llenado de piscina de Marca B en marzo por 5.000", planificador=[("registrar_evento", {"marca": "Marca B", "mes": 3, "monto": 5000})])

    op = r.propuesta.operaciones[0]
    assert (op.entidad, op.mes, op.monto, op.nombre) == ("Marca B", 3, 5000, "Llenado de piscina")


def test_fija_una_meta_de_periodo_con_el_metodo_pedido(conversar):
    r, _ = conversar("SOM de Marca A en 15 % en partes iguales", planificador=[
        ("fijar_restriccion", {"variable": "participacion", "marca": "Marca A", "periodo": "ano", "valor": 15, "metodo": "iguales"})])

    op = r.propuesta.operaciones[0]
    assert (op.valor, op.metodo, r.propuesta.simulacion.valida) == (pytest.approx(0.15), "iguales", True)
    assert r.viabilidad.semaforo == "verde"


def test_rn_52_aplicar_la_cobertura_historica_usa_la_del_servidor(conversar):
    r, _ = conversar("aplica la cobertura histórica de Marca A", operaciones=[fijar("cobertura", "Marca A", {1: 1.4})], planificador=[
        ("fijar_restriccion", {"variable": "cobertura", "marca": "Marca A", "periodo": "ano", "cobertura_historica": True, "valor": 9})])

    assert r.propuesta.operaciones[0].valor == pytest.approx(1.0)


def test_una_meta_sin_cifra_la_pide(conversar):
    r, _ = conversar("fija la meta del año", mercado="M1", planificador=[("fijar_restriccion", {"variable": "mercado", "periodo": "ano"})])

    assert (r.propuesta, r.texto) == (None, h.FALTA_CIFRA)


def test_cambia_la_variable_que_se_calcula(conversar):
    r, _ = conversar("que se calcule la evacuación de Marca A desde el SOM", planificador=[("cambiar_modo_calculo", {"marca": "Marca A", "deriva": "evacuacion"})])

    op = r.propuesta.operaciones[0]
    assert (op.tipo, op.entidad, op.deriva, op.meses) == ("cambiar_modo", "Marca A", "evacuacion", [])
    assert r.texto.startswith("Marca A: la evacuación se calcula a partir de la participación.")


@pytest.mark.parametrize("falta, frase", [
    ("variable", "¿Qué variable"), ("periodo_o_cifra", "Indíqueme el mes"), ("marcas_foco", "Necesito las marcas foco"),
    ("evento", "Indíqueme la marca, el mes y el monto"), ("no_disponible", "Eso todavía no lo puedo hacer"),
])
def test_un_mensaje_incompleto_pide_lo_que_falta_sin_proponer(conversar, falta, frase):
    r, _ = conversar("fija algo", planificador=[("pedir_dato", {"falta": falta})])

    assert r.propuesta is None and r.texto.startswith(frase)
