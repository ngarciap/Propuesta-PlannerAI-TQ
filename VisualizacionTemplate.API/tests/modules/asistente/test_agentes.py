import anthropic
import httpx
import pytest

from core.config import Settings
from modules.asistente import llm, service

FIJAR = ("fijar_celdas", {"variable": "mercado", "mercado": "M1", "valores": {"11": 1200}})
CAIDO = anthropic.APIConnectionError(request=httpx.Request("POST", "https://x"))


def herramientas(respuesta):
    return [(x.agente, x.herramienta) for x in respuesta.acciones]


def test_rn_97_el_orquestador_delega_en_el_planificador_y_la_respuesta_dice_quien_uso_que(conversar):
    r, cliente = conversar("Pon 1.200 en noviembre para M1", planificador=[FIJAR])

    assert [n for n, _ in cliente.pedidos] == ["orquestador", "planificador"]
    assert herramientas(r) == [("planificador", "fijar_celdas")]
    assert r.acciones[0].parametros == {"variable": "mercado", "mercado": "M1", "valores": {11: 1200}}


def test_rn_97_cada_agente_solo_recibe_sus_herramientas_y_debe_elegir_una(conversar):
    _, cliente = conversar("Pon 1.200 en noviembre para M1 y dime cómo está el mercado", planificador=[FIJAR], analista=[("consultar_mercado", {})])

    nombres = {n: {h["name"] for h in p["tools"]} for n, p in cliente.pedidos}
    escriben = {"fijar_celdas", "copiar_forecast", "fijar_restriccion", "redistribuir_marcas", "distribuir_total", "ajustar_gradual", "cambiar_modo_calculo", "registrar_evento"}
    assert nombres["orquestador"] == {"delegar_analista", "delegar_planificador", "conversar"}
    assert escriben < nombres["planificador"] and not escriben & nombres["analista"]
    assert all(p["tool_choice"] == {"type": "any"} and p["model"] == "modelo-x" for _, p in cliente.pedidos)


def test_rn_97_una_herramienta_de_otro_agente_no_se_ejecuta(conversar, cliente_falso):
    cliente = cliente_falso(orquestador=[[("delegar_analista", {"continua": False})]], analista=[[FIJAR], [FIJAR]])

    r, _ = conversar("¿cómo está el mercado?", cliente=cliente)

    assert (r.propuesta, r.acciones) == (None, []) and r.texto.startswith("No pude interpretar")


def test_una_llamada_mal_formada_se_devuelve_con_su_error_y_tiene_un_intento_mas(conversar, cliente_falso):
    mala = ("fijar_celdas", {"variable": "mercado", "valores": {"trece": 5}})
    cliente = cliente_falso(orquestador=[[("delegar_planificador", {"continua": False})]], planificador=[[FIJAR, mala], [FIJAR]])

    r, _ = conversar("Pon 1.200 en noviembre para M1", cliente=cliente)

    resultados = cliente.de("planificador")[1]["messages"][-1]["content"]
    assert [(x["tool_use_id"], x["is_error"]) for x in resultados] == [("t0", False), ("t1", True)]
    assert "valores" in resultados[1]["content"]
    assert len(r.propuesta.operaciones) == 1


@pytest.mark.parametrize("respuesta", [[], [("herramienta_ajena", {})], [("fijar_celdas", {"variable": "mercado", "valores": {"11": -5}})]])
def test_sin_una_llamada_utilizable_no_se_aplica_nada_ni_se_lee_texto_del_modelo(conversar, cliente_falso, respuesta):
    cliente = cliente_falso(orquestador=[[("delegar_planificador", {"continua": False})]], planificador=[respuesta, respuesta])

    r, _ = conversar("pon algo", cliente=cliente)

    assert r.propuesta is None
    assert r.texto == service.SIN_INTERPRETAR


@pytest.mark.parametrize("guion", [
    {"orquestador": [CAIDO]},
    {"orquestador": [[("delegar_planificador", {"continua": False})]], "planificador": [CAIDO]},
])
def test_rn_136_si_el_proveedor_falla_lo_dice_y_lo_registra(conversar, cliente_falso, caplog, guion):
    r, _ = conversar("pon 5 en noviembre para M1", cliente=cliente_falso(**guion))

    assert (r.texto, r.propuesta) == (service.SIN_PROVEEDOR, None)
    assert "APIConnectionError" in caplog.text


def test_rn_136_sin_llave_el_asistente_no_esta_disponible(datos_plan):
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="", _env_file=None)) is None
    solicitud = service.a.SolicitudMensaje(contexto={"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}, mensaje="hola")
    assert service.responder(datos_plan, solicitud, None, "modelo-x", []).texto == service.SIN_PROVEEDOR


def test_la_url_del_proveedor_exige_https_salvo_en_local():
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://127.0.0.1:8099", _env_file=None))
    with pytest.raises(ValueError):
        llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://proveedor.example.com", _env_file=None))


@pytest.mark.parametrize("motivo", list(service.CHARLA))
def test_rn_106_la_charla_recibe_una_frase_fija_del_servidor_y_no_llega_a_otro_agente(conversar, motivo):
    r, cliente = conversar("¿Hola, cómo estás?", orquestador=[("conversar", {"motivo": motivo})])

    assert (r.texto, r.propuesta, herramientas(r)) == (service.CHARLA[motivo], None, [("orquestador", "conversar")])
    assert len(cliente.pedidos) == 1


def test_rn_106_los_motivos_de_charla_son_los_del_esquema():
    assert set(service.Conversar.model_json_schema()["properties"]["motivo"]["enum"]) == set(service.CHARLA)


def test_la_pantalla_viaja_en_el_prompt_y_el_mensaje_como_dato(conversar):
    _, cliente = conversar("Pon 5 en marzo para M1", planificador=[FIJAR])

    pedido = cliente.de("orquestador")[0]
    assert "país Colombia" in pedido["system"] and "año 2027" in pedido["system"]
    assert "Mercado: M1; sus marcas: Marca A, Marca B. Mercado: M2; sus marcas: Marca C" in pedido["system"]
    assert pedido["messages"] == [{"role": "user", "content": "Pon 5 en marzo para M1"}]


def test_con_un_mercado_filtrado_el_prompt_solo_nombra_ese(conversar):
    _, cliente = conversar("Pon 5 en marzo", planificador=[FIJAR], mercado="M1")

    assert "Mercado: M1" in cliente.de("planificador")[0]["system"] and "M2" not in cliente.de("planificador")[0]["system"]


@pytest.mark.parametrize("pais, unidad", [("Colombia", "millones de pesos"), ("Ecuador", "miles de dólares")])
def test_rn_135_los_agentes_reciben_la_unidad_de_la_pantalla(conversar, datos_plan, pais, unidad):
    _, cliente = conversar("pon 5 en marzo", planificador=[FIJAR], datos=datos_plan.assign(pais=pais), contexto={"pais": pais})

    assert all(f"Cifras en {unidad}." in p["system"] for _, p in cliente.pedidos)


HISTORIAL = [
    {"mensaje": "copia el forecast de mercado", "acciones": [
        {"agente": "planificador", "herramienta": "copiar_forecast", "parametros": {"variables": ["mercado"], "pais": "Ecuador"}}]},
    {"mensaje": "gracias", "acciones": [{"agente": "orquestador", "herramienta": "conversar", "parametros": {"motivo": "gracias"}}]},
]
COPIAR = [("copiar_forecast", {"variables": ["participacion"]})]


def test_rn_137_el_orquestador_recibe_los_mensajes_anteriores_y_lo_que_se_hizo_sin_los_filtros_de_entonces(conversar):
    _, cliente = conversar("también el SOM", planificador=COPIAR, continua=True, historial=HISTORIAL)

    mensajes = cliente.de("orquestador")[0]["messages"]
    assert [m["role"] for m in mensajes] == ["user", "assistant", "user", "assistant", "user"]
    assert "copiar_forecast" in mensajes[1]["content"] and "Ecuador" not in mensajes[1]["content"]


def test_rn_137_si_el_mensaje_continua_el_agente_recibe_el_ultimo_turno_con_accion(conversar):
    _, cliente = conversar("también el SOM", planificador=COPIAR, continua=True, historial=HISTORIAL)

    encargo = cliente.de("planificador")[0]["messages"][0]["content"]
    assert "Turno anterior: «copia el forecast de mercado»" in encargo and encargo.endswith("Mensaje actual: también el SOM")


def test_rn_137_si_el_mensaje_se_entiende_solo_el_agente_no_recibe_la_conversacion(conversar):
    _, cliente = conversar("Pon 1.200 en noviembre para M1", planificador=[FIJAR], historial=HISTORIAL)

    assert cliente.de("planificador")[0]["messages"] == [{"role": "user", "content": "Pon 1.200 en noviembre para M1"}]


@pytest.mark.parametrize("llamada, pregunta", [
    (("copiar_forecast", {}), "planificador"),
    (("pedir_dato", {"falta": "periodo_o_cifra"}), "planificador"),
    (("pedir_dato", {"falta": "no_disponible"}), None),
    (("copiar_forecast", {"variables": ["mercado"], "pais": "Ecuador"}), None),
    (("copiar_forecast", {"variables": ["mercado"]}), None),
])
def test_rn_147_la_respuesta_dice_que_agente_quedo_esperando_un_dato(conversar, llamada, pregunta):
    assert conversar("copia el forecast", planificador=[llamada])[0].pregunta == pregunta


def test_rn_147_el_orquestador_sabe_que_el_ultimo_turno_quedo_en_pregunta(conversar):
    pregunta = {"mensaje": "copia el forecast", "acciones": [{"agente": "planificador", "herramienta": "copiar_forecast"}], "pregunta": "planificador"}

    def recibido(*historial):
        _, cliente = conversar("mercado", planificador=COPIAR, continua=True, historial=list(historial))
        return [m["content"] for m in cliente.de("orquestador")[0]["messages"]]

    assert "delegar_planificador con continua true" in recibido(pregunta)[1]
    assert not any("espera la respuesta" in m for m in recibido(pregunta, HISTORIAL[1]))


def delegar_partes(del_analista, del_planificador):
    return [("delegar_analista", {"continua": False, "parte": del_analista}), ("delegar_planificador", {"continua": False, "parte": del_planificador})]


def test_rn_97_un_mensaje_mixto_le_da_a_cada_agente_su_parte_literal(conversar):
    r, cliente = conversar("pon 1.200 en noviembre para M1 y dime cómo está el mercado", [FIJAR], [("consultar_mercado", {})],
                           delegar_partes("dime cómo está el mercado", "pon 1.200 en noviembre para M1"))

    assert cliente.de("analista")[0]["messages"][0]["content"] == "dime cómo está el mercado"
    assert cliente.de("planificador")[0]["messages"][0]["content"] == "pon 1.200 en noviembre para M1"
    assert r.propuesta.simulacion.valida and r.graficos[0].vista == "mercado"


def test_una_parte_que_no_es_literal_se_descarta_y_el_agente_lee_el_mensaje_completo(conversar):
    mensaje = "pon 1.200 en noviembre para M1 y dime cómo está el mercado"

    _, cliente = conversar(mensaje, [FIJAR], [("consultar_mercado", {})], delegar_partes("mercado en 9.999", "pon 9.999 cada mes"))

    assert cliente.de("planificador")[0]["messages"][0]["content"] == mensaje


def test_si_un_cambio_del_mensaje_no_se_puede_hacer_no_se_aplica_ninguno_y_se_dice(conversar):
    r, _ = conversar("pon 1.200 en noviembre para M1 y 5 en marzo", planificador=[FIJAR, ("fijar_celdas", {"variable": "mercado", "valores": {"3": 5}})])

    assert r.propuesta is None
    assert r.texto == "¿En qué mercado? Opciones: M1 o M2. No apliqué ningún cambio."
