from types import SimpleNamespace

import anthropic
import httpx
import pytest

from modules.planeacion.schemas import Contexto, FijarCeldas

from core.config import Settings
from modules.asistente import llm
from modules.asistente import schemas as a
from modules.asistente import service

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


class ClienteFalso:
    def __init__(self, bloques=None, error=None):
        self.bloques, self.error, self.llamadas = bloques or [], error, []
        self.messages = SimpleNamespace(create=self._crear)

    def _crear(self, **kw):
        self.llamadas.append(kw)
        if self.error:
            raise self.error
        return SimpleNamespace(content=self.bloques, stop_reason="end_turn")


def llamada(mercado, valores=None, **filtros):
    nombrado = {"mercado": mercado} if mercado else {}
    con_valores = {"valores": valores} if valores is not None else {}
    return SimpleNamespace(type="tool_use", name=llm.HERRAMIENTA, input={**nombrado, **con_valores, **filtros})


def periodos_de(**periodo):
    return llamada("M1", periodos=[periodo])


def varios(*periodos, valores=None):
    return llamada("M1", valores=valores, periodos=list(periodos))


def no_aplica(motivo):
    return SimpleNamespace(type="tool_use", name=llm.NO_APLICA, input={"motivo": motivo})


def responder(datos, mensaje, cliente, contexto=CTX, mercado=None, operaciones=(), escenario=None, planes=()):
    solicitud = a.SolicitudMensaje(contexto=contexto, operaciones=list(operaciones), mensaje=mensaje, mercado=mercado, escenario=escenario,
                                   planes=list(planes))
    return service.responder(datos, solicitud, cliente=cliente, modelo="modelo-x")


def test_rn_102_una_instruccion_de_cifras_llega_como_propuesta_simulada_sin_escribir(datos_plan):
    cliente = ClienteFalso([llamada("M1", {"11": 1200, "12": 1350})])

    r = responder(datos_plan, "Pon 1.200 en noviembre y 1.350 en diciembre para M1", cliente)

    op = r.propuesta.operaciones[0]
    assert (r.agente, op.tipo, op.variable, op.entidad, op.valores) == ("cifras", "fijar_celdas", "mercado", "M1", {11: 1200, 12: 1350})
    assert r.propuesta.simulacion.valida
    assert r.texto == "M1: noviembre 1.200, diciembre 1.350. Queda pendiente hasta «Guardar»."


def test_los_mercados_y_filtros_viajan_en_el_prompt_y_el_mensaje_como_dato(datos_plan):
    cliente = ClienteFalso()

    responder(datos_plan, "Pon 5 en marzo para M1", cliente)

    pedido = cliente.llamadas[0]
    assert "mercados M1, M2" in pedido["system"] and "país Colombia" in pedido["system"]
    assert pedido["messages"] == [{"role": "user", "content": "Pon 5 en marzo para M1"}]
    assert pedido["model"] == "modelo-x"


def test_rn_102_un_mes_cerrado_se_rechaza_en_la_simulacion(datos_plan):
    r = responder(datos_plan, "pon 100 en enero para M1", ClienteFalso([llamada("M1", {"1": 100})]), {**CTX, "ano": 2026})

    assert not r.propuesta.simulacion.valida
    assert "cerrado" in r.propuesta.simulacion.errores[0]
    assert r.texto.startswith("No se pudo aplicar:") and "cerrado" in r.texto


@pytest.mark.parametrize("bloques", [
    [],
    [SimpleNamespace(type="text", text="Bogotá es la capital")],
    [no_aplica("motivo_inventado")],
    [SimpleNamespace(type="tool_use", name="herramienta_ajena", input={})],
    [llamada("M1", {"11": -5})],
    [llamada("M1", {"trece": 5})],
])
def test_sin_instruccion_utilizable_responde_la_ayuda_sin_propuesta(datos_plan, bloques):
    r = responder(datos_plan, "pon algo", ClienteFalso(bloques))

    assert r.propuesta is None
    assert "Puedo ayudarle" in r.texto


def test_si_falta_el_mercado_el_sistema_lo_pregunta_con_sus_opciones(datos_plan):
    r = responder(datos_plan, "pon 35000 en noviembre", ClienteFalso([no_aplica("falta_mercado")]))

    assert (r.agente, r.propuesta, r.texto) == ("cifras", None, "¿En qué mercado? Opciones: M1 o M2.")


def test_si_falta_el_mes_o_la_cifra_el_sistema_da_un_ejemplo(datos_plan):
    r = responder(datos_plan, "pon algo", ClienteFalso([no_aplica("falta_mes_o_cifra")]))

    assert "Indíqueme el mes, el trimestre o el año y la cifra" in r.texto


def test_un_mensaje_fuera_de_tema_recibe_la_ayuda_y_nunca_texto_del_modelo(datos_plan):
    r = responder(datos_plan, "cuál es la capital de Colombia", ClienteFalso([no_aplica("fuera_de_tema")]))

    assert (r.propuesta, r.texto) == (None, service.AYUDA)


def test_el_modelo_siempre_debe_elegir_una_herramienta(datos_plan):
    cliente = ClienteFalso()

    responder(datos_plan, "hola", cliente)

    pedido = cliente.llamadas[0]
    assert pedido["tool_choice"] == {"type": "any"}
    assert [h["name"] for h in pedido["tools"]] == [llm.HERRAMIENTA, llm.NO_APLICA]


def test_sin_mercado_nombrado_y_varios_posibles_el_sistema_pregunta_en_lugar_de_adivinar(datos_plan):
    r = responder(datos_plan, "pon 5 en noviembre", ClienteFalso([llamada(None, {"11": 5})]))

    assert (r.propuesta, r.texto) == (None, "¿En qué mercado? Opciones: M1 o M2.")


def test_con_un_mercado_filtrado_solo_se_permite_ese_y_el_prompt_dice_la_pantalla(datos_plan):
    cliente = ClienteFalso([llamada(None, {"11": 5})])

    r = responder(datos_plan, "pon 5 en noviembre", cliente, mercado="M1")

    pedido = cliente.llamadas[0]
    assert "mercado M1 (el único permitido)" in pedido["system"] and "año 2027" in pedido["system"]
    assert r.propuesta.operaciones[0].entidad == "M1"


def test_con_un_mercado_filtrado_pedir_otro_no_deja_propuesta(datos_plan):
    r = responder(datos_plan, "pon 5 en noviembre para M2", ClienteFalso([llamada("M2", {"11": 5})]), mercado="M1")

    assert r.propuesta is None
    assert "Solo puedo fijar cifras de M1 en el plan que se ve" in r.texto


def test_un_mercado_que_no_es_del_plan_que_se_ve_se_dice(datos_plan):
    cliente = ClienteFalso()

    r = responder(datos_plan, "pon 5 en noviembre", cliente, mercado="Otro")

    assert (r.propuesta, cliente.llamadas) == (None, [])
    assert "no es un mercado del plan que se ve" in r.texto


@pytest.mark.parametrize("filtro, valor", [("ano", 2026), ("pais", "Ecuador"), ("linea", "Vitaminas"), ("tipo_venta", "Institucional")])
def test_una_instruccion_de_otro_filtro_no_deja_propuesta_y_lo_dice(datos_plan, filtro, valor):
    r = responder(datos_plan, "pon 5 en noviembre", ClienteFalso([llamada("M1", {"11": 5}, **{filtro: valor})]))

    assert r.propuesta is None
    assert "otro filtro" in r.texto and str(valor) in r.texto


def test_un_filtro_igual_al_de_la_pantalla_no_estorba(datos_plan):
    r = responder(datos_plan, "pon 5 en noviembre de 2027", ClienteFalso([llamada("M1", {"11": 5}, ano=2027, pais="colombia")]))

    assert r.propuesta.operaciones[0].valores == {11: 5}


def test_si_falla_el_proveedor_lo_dice_y_lo_registra(datos_plan, caplog):
    error = anthropic.APIConnectionError(request=httpx.Request("POST", "https://x"))

    r = responder(datos_plan, "pon 5 en noviembre para M1", ClienteFalso(error=error))

    assert r.propuesta is None
    assert r.texto.startswith("No pude interpretar")
    assert "APIConnectionError" in caplog.text


def test_una_regla_que_coincide_no_llama_al_llm(datos_plan):
    cliente = ClienteFalso()

    r = responder(datos_plan, "Fija la participación de Marca A en 18 %", cliente)

    assert (r.agente, cliente.llamadas) == ("participacion", [])


@pytest.mark.parametrize("mensaje", [
    "deja todos los meses del 2027 para el mercado en 40mil millones", "Pon el mercado en 1.200 en marzo", "Que crezca el mercado 8 % en el año",
])
def test_rn_135_una_orden_que_nombra_el_mercado_fija_cifras_y_no_responde_la_consulta(datos_plan, mensaje):
    r = responder(datos_plan, mensaje, ClienteFalso([llamada(None, {str(m): 40000 for m in range(1, 13)})]), mercado="M1")

    assert r.agente == "cifras"
    assert r.propuesta.operaciones[0].valores == {m: 40000 for m in range(1, 13)}


@pytest.mark.parametrize("mensaje, agente", [("¿Cuánto creció el mercado en 2026?", "mercado"), ("¿Por qué el forecast da 40.000 en marzo?", "forecast")])
def test_rn_135_una_pregunta_sigue_en_su_agente_sin_llamar_al_llm(datos_plan, mensaje, agente):
    cliente = ClienteFalso()

    assert (responder(datos_plan, mensaje, cliente).agente, cliente.llamadas) == (agente, [])


@pytest.mark.parametrize("pais, unidad", [("Colombia", "millones de pesos"), ("Ecuador", "miles de dólares")])
def test_rn_135_el_modelo_recibe_la_unidad_de_la_pantalla(pais, unidad):
    cliente = ClienteFalso()

    llm.interpretar(cliente, "modelo-x", "pon 5 en marzo", Contexto(**{**CTX, "pais": pais}), ["M1"], [3], "M1")

    assert f"unidad de la pantalla, {unidad}:" in cliente.llamadas[0]["system"]


def test_sin_llave_no_hay_cliente_y_el_comportamiento_es_el_de_siempre(datos_plan):
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="", _env_file=None)) is None
    assert responder(datos_plan, "hola", None).agente == "ayuda"


def test_la_url_del_proveedor_exige_https_salvo_en_local():
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://127.0.0.1:8099", _env_file=None))
    with pytest.raises(ValueError):
        llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://proveedor.example.com", _env_file=None))


@pytest.fixture
def datos_escenarios(datos_plan):
    revisiones = {f"{variable}_rev{n}": 0.0 for variable in ("mercado", "evacuacion") for n in range(1, 5)}
    return datos_plan.assign(mercado_ppto=3000.0, evacuacion_ppto=300.0, **revisiones)


def valores_de(r):
    return r.propuesta.operaciones[0].valores


def test_rn_104_el_trimestre_se_reparte_proporcional_a_lo_que_se_ve_incluidos_los_meses_ya_digitados(datos_plan):
    digitado = FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={4: 500})
    cliente = ClienteFalso([periodos_de(alcance="trimestre", trimestre=2, total=5000)])

    r = responder(datos_plan, "pon el trimestre 2 en 5.000", cliente, operaciones=[digitado])

    assert valores_de(r) == pytest.approx({4: 1000, 5: 2000, 6: 2000})
    assert r.propuesta.simulacion.valida
    assert r.texto.startswith("M1: trimestre 2 5.000, repartido proporcionalmente entre los meses")


def test_rn_104_el_total_ano_se_reparte_entre_los_doce_meses(datos_plan):
    r = responder(datos_plan, "pon el año en 24.000", ClienteFalso([periodos_de(alcance="ano", total=24000)]))

    assert valores_de(r) == pytest.approx({m: 2000 for m in range(1, 13)})
    assert "total año 24.000" in r.texto


def test_rn_104_el_crecimiento_ajusta_el_total_año_sobre_el_año_en_curso_que_se_ve(datos_escenarios):
    cliente = ClienteFalso([periodos_de(alcance="ano", crecimiento_pct=10)])

    r = responder(datos_escenarios, "crezca el año 10 %", cliente, escenario="PPTO")

    assert sum(valores_de(r).values()) == pytest.approx(17600)
    assert valores_de(r)[1] == pytest.approx(17600 / 12)
    assert "total año 17.600 (+10,0 % frente a 16.000)" in r.texto


def test_rn_104_el_crecimiento_cuenta_los_estimados_digitados(datos_escenarios):
    digitado = FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={11: 5000})
    cliente = ClienteFalso([periodos_de(alcance="ano", crecimiento_pct=10)])

    r = responder(datos_escenarios, "crezca el año 10 %", cliente, escenario="PPTO",
                  planes=[{"contexto": {**CTX, "ano": 2026}, "operaciones": [digitado]}])

    assert "frente a 18.000" in r.texto


def test_rn_104_el_crecimiento_sigue_el_escenario_de_la_pantalla(datos_escenarios):
    datos = datos_escenarios.assign(mercado_rev2=lambda d: d["mercado_ppto"] * 2)
    cliente = ClienteFalso([periodos_de(alcance="ano", crecimiento_pct=0)])

    r = responder(datos, "no crezca el año", cliente, escenario="2DA. REV.")

    assert sum(valores_de(r).values()) == pytest.approx(10 * 1000 + 2 * 6000)


@pytest.mark.parametrize("contexto, escenario, frase", [
    (CTX, None, "solo se puede pedir desde SO Móvil"),
    ({**CTX, "ano": 2026}, "PPTO", "año siguiente al año en curso"),
])
def test_el_crecimiento_sin_la_pantalla_de_so_movil_se_rechaza_con_su_motivo(datos_escenarios, contexto, escenario, frase):
    r = responder(datos_escenarios, "crezca el año 10 %", ClienteFalso([periodos_de(alcance="ano", crecimiento_pct=10)]),
                  contexto=contexto, escenario=escenario)

    assert r.propuesta is None and frase in r.texto


def test_un_total_menor_que_lo_ya_cerrado_se_rechaza(datos_plan):
    r = responder(datos_plan, "pon el trimestre 4 en 500", ClienteFalso([periodos_de(alcance="trimestre", trimestre=4, total=500)]),
                  contexto={**CTX, "ano": 2026})

    assert r.propuesta is None and "menor que lo ya cerrado" in r.texto


def test_el_trimestre_con_meses_cerrados_solo_reparte_en_los_abiertos(datos_plan):
    r = responder(datos_plan, "pon el trimestre 4 en 4.000", ClienteFalso([periodos_de(alcance="trimestre", trimestre=4, total=4000)]),
                  contexto={**CTX, "ano": 2026})

    assert valores_de(r) == pytest.approx({11: 1500, 12: 1500})


@pytest.mark.parametrize("llamada_modelo", [
    periodos_de(alcance="trimestre", trimestre=5, total=100),
    periodos_de(alcance="trimestre", trimestre=2),
    periodos_de(alcance="trimestre", trimestre=2, total=100, crecimiento_pct=5),
    periodos_de(alcance="ano"),
    periodos_de(alcance="ano", total=100, crecimiento_pct=5),
    llamada("M1"),
])
def test_una_instruccion_incompleta_pide_el_dato_con_un_ejemplo(datos_plan, llamada_modelo):
    r = responder(datos_plan, "pon algo", ClienteFalso([llamada_modelo]))

    assert r.propuesta is None and r.texto.startswith("Indíqueme el mes, el trimestre o el año")


def test_un_crecimiento_de_menos_cien_por_ciento_o_peor_se_rechaza(datos_plan):
    r = responder(datos_plan, "baje el año 100 %", ClienteFalso([periodos_de(alcance="ano", crecimiento_pct=-100)]))

    assert r.propuesta is None and "-100 %" in r.texto


def test_un_total_negativo_no_pasa_la_validacion_del_esquema(datos_plan):
    r = responder(datos_plan, "pon el año en -5", ClienteFalso([periodos_de(alcance="ano", total=-5)]))

    assert r.propuesta is None and r.texto.startswith("No pude interpretar")


def test_con_un_mercado_en_pantalla_nunca_se_pregunta_el_mercado(datos_plan):
    r = responder(datos_plan, "el crecimiento del trimestre 2 sea 3 %", ClienteFalso([no_aplica("falta_mercado")]), mercado="M1")

    assert r.texto.startswith("Indíqueme el mes, el trimestre o el año")


def test_rn_104_el_crecimiento_de_un_trimestre_se_mide_contra_el_mismo_trimestre_del_año_en_curso(datos_escenarios):
    cliente = ClienteFalso([periodos_de(alcance="trimestre", trimestre=3, crecimiento_pct=2)])

    r = responder(datos_escenarios, "pon el crecimiento del trimestre 3 en 2 %", cliente, escenario="PPTO")

    assert valores_de(r) == pytest.approx({7: 1020, 8: 1020, 9: 1020})
    assert "trimestre 3 3.060 (+2,0 % frente a 3.000)" in r.texto


def test_el_trimestre_con_meses_cerrados_crece_sobre_su_base_y_reparte_solo_en_los_abiertos(datos_escenarios):
    cliente = ClienteFalso([periodos_de(alcance="trimestre", trimestre=4, crecimiento_pct=10)])

    r = responder(datos_escenarios, "el trimestre 4 crece 10 %", cliente, escenario="PPTO")

    assert sum(valores_de(r).values()) == pytest.approx(7700)
    assert set(valores_de(r)) == {10, 11, 12}
    assert "frente a 7.000" in r.texto


def test_el_crecimiento_de_un_trimestre_sin_escenario_se_rechaza(datos_escenarios):
    r = responder(datos_escenarios, "pon el crecimiento del trimestre 3 en 2 %",
                  ClienteFalso([periodos_de(alcance="trimestre", trimestre=3, crecimiento_pct=2)]))

    assert r.propuesta is None and "solo se puede pedir desde SO Móvil" in r.texto


def test_un_mensaje_fuera_de_tema_se_etiqueta_como_ayuda_y_no_como_cifras(datos_plan):
    r = responder(datos_plan, "¿Hola, cómo estás?", ClienteFalso([no_aplica("fuera_de_tema")]))

    assert (r.agente, r.texto) == ("ayuda", service.AYUDA)


@pytest.mark.parametrize("motivo", list(llm.CHARLA))
def test_rn_106_la_charla_breve_recibe_una_frase_natural_fija_del_servidor_sin_propuesta(datos_plan, motivo):
    r = responder(datos_plan, "¿Hola, cómo estás?", ClienteFalso([no_aplica(motivo)]))

    assert (r.agente, r.propuesta, r.texto) == ("ayuda", None, llm.CHARLA[motivo])


def test_rn_106_los_motivos_de_charla_viajan_en_el_esquema_de_la_herramienta():
    esquema = next(h for h in llm._herramientas() if h["name"] == llm.NO_APLICA)

    assert set(llm.CHARLA) <= set(esquema["input_schema"]["properties"]["motivo"]["enum"])


def test_rn_104_dos_trimestres_con_crecimiento_distinto_se_aplican_en_una_sola_propuesta(datos_escenarios):
    cliente = ClienteFalso([varios({"alcance": "trimestre", "trimestre": 2, "crecimiento_pct": 5},
                                   {"alcance": "trimestre", "trimestre": 3, "crecimiento_pct": 3})])

    r = responder(datos_escenarios, "el T2 crece 5 % y el T3 3 %", cliente, escenario="PPTO")

    assert len(r.propuesta.operaciones) == 1
    assert valores_de(r) == pytest.approx({4: 1050, 5: 1050, 6: 1050, 7: 1030, 8: 1030, 9: 1030})
    assert "trimestre 2 3.150 (+5,0 %" in r.texto and "trimestre 3 3.090 (+3,0 %" in r.texto


def test_rn_104_un_trimestre_en_porcentaje_y_otro_en_valor_se_aplican_juntos(datos_escenarios):
    cliente = ClienteFalso([varios({"alcance": "trimestre", "trimestre": 2, "crecimiento_pct": 5},
                                   {"alcance": "trimestre", "trimestre": 3, "total": 6000})])

    r = responder(datos_escenarios, "el T2 crece 5 % y el T3 en 6.000", cliente, escenario="PPTO")

    assert valores_de(r) == pytest.approx({4: 1050, 5: 1050, 6: 1050, 7: 2000, 8: 2000, 9: 2000})


def test_rn_104_un_trimestre_y_un_mes_suelto_se_aplican_juntos(datos_plan):
    cliente = ClienteFalso([varios({"alcance": "trimestre", "trimestre": 2, "total": 9000}, valores={"11": 700})])

    r = responder(datos_plan, "T2 en 9.000 y noviembre 700", cliente)

    assert valores_de(r) == pytest.approx({4: 3000, 5: 3000, 6: 3000, 11: 700})


@pytest.mark.parametrize("pedido", [
    varios({"alcance": "trimestre", "trimestre": 2, "total": 100}, {"alcance": "ano", "total": 100}),
    varios({"alcance": "trimestre", "trimestre": 2, "total": 100}, {"alcance": "trimestre", "trimestre": 2, "total": 200}),
    varios({"alcance": "trimestre", "trimestre": 2, "total": 100}, valores={"4": 5}),
])
def test_rn_104_los_periodos_solapados_se_rechazan_sin_propuesta(datos_plan, pedido):
    r = responder(datos_plan, "pon varios", ClienteFalso([pedido]))

    assert r.propuesta is None and "se solapan" in r.texto


def test_rn_104_si_un_periodo_falla_no_se_aplica_ninguno(datos_escenarios):
    cliente = ClienteFalso([varios({"alcance": "trimestre", "trimestre": 2, "total": 5000},
                                   {"alcance": "trimestre", "trimestre": 3, "total": 1000, "crecimiento_pct": 2})])

    r = responder(datos_escenarios, "dos periodos", cliente, escenario="PPTO")

    assert r.propuesta is None and r.texto.startswith("Indíqueme el mes, el trimestre o el año")
