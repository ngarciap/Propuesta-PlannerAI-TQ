from types import SimpleNamespace

import anthropic
import httpx
import pytest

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


def llamada(mercado, valores, **filtros):
    nombrado = {"mercado": mercado} if mercado else {}
    return SimpleNamespace(type="tool_use", name=llm.HERRAMIENTA, input={**nombrado, "valores": valores, **filtros})


def no_aplica(motivo):
    return SimpleNamespace(type="tool_use", name=llm.NO_APLICA, input={"motivo": motivo})


def responder(datos, mensaje, cliente, contexto=CTX, mercado=None):
    solicitud = a.SolicitudMensaje(contexto=contexto, operaciones=[], mensaje=mensaje, mercado=mercado)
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

    assert "Indíqueme el mes y la cifra" in r.texto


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


def test_sin_llave_no_hay_cliente_y_el_comportamiento_es_el_de_siempre(datos_plan):
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="", _env_file=None)) is None
    assert responder(datos_plan, "hola", None).agente == "ayuda"


def test_la_url_del_proveedor_exige_https_salvo_en_local():
    assert llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://127.0.0.1:8099", _env_file=None))
    with pytest.raises(ValueError):
        llm.crear_cliente(Settings(BE_LLM_API_KEY="k", BE_LLM_BASE_URL="http://proveedor.example.com", _env_file=None))
