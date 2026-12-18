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
        return SimpleNamespace(content=self.bloques)


def llamada(mercado, valores):
    return SimpleNamespace(type="tool_use", name=llm.HERRAMIENTA, input={"mercado": mercado, "valores": valores})


def responder(datos, mensaje, cliente, contexto=CTX):
    return service.responder(datos, a.SolicitudMensaje(contexto=contexto, operaciones=[], mensaje=mensaje), cliente=cliente, modelo="modelo-x")


def test_rn_102_una_instruccion_de_cifras_llega_como_propuesta_simulada_sin_escribir(datos_plan):
    cliente = ClienteFalso([llamada("M1", {"11": 1200, "12": 1350})])

    r = responder(datos_plan, "Pon 1.200 en noviembre y 1.350 en diciembre para M1", cliente)

    op = r.propuesta.operaciones[0]
    assert (r.agente, op.tipo, op.variable, op.entidad, op.valores) == ("cifras", "fijar_celdas", "mercado", "M1", {11: 1200, 12: 1350})
    assert r.propuesta.simulacion.valida


def test_el_mercado_viaja_como_enum_cerrado_y_el_mensaje_como_dato(datos_plan):
    cliente = ClienteFalso()

    responder(datos_plan, "Pon 5 en marzo para M1", cliente)

    pedido = cliente.llamadas[0]
    assert pedido["tools"][0]["input_schema"]["properties"]["mercado"]["enum"] == ["M1", "M2"]
    assert pedido["messages"] == [{"role": "user", "content": "Pon 5 en marzo para M1"}]
    assert pedido["model"] == "modelo-x"


def test_rn_102_un_mes_cerrado_se_rechaza_en_la_simulacion(datos_plan):
    r = responder(datos_plan, "pon 100 en enero para M1", ClienteFalso([llamada("M1", {"1": 100})]), {**CTX, "ano": 2026})

    assert not r.propuesta.simulacion.valida
    assert "cerrado" in r.propuesta.simulacion.errores[0]


@pytest.mark.parametrize("bloques", [
    [],
    [SimpleNamespace(type="text", name="x", input={})],
    [llamada("Mercado inventado", {"11": 5})],
    [llamada("M1", {"11": -5})],
    [llamada("M1", {"trece": 5})],
])
def test_sin_instruccion_utilizable_responde_la_ayuda_sin_propuesta(datos_plan, bloques):
    r = responder(datos_plan, "pon algo", ClienteFalso(bloques))

    assert r.propuesta is None
    assert "Puedo ayudarle" in r.texto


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
