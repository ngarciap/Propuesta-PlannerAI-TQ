import pytest

from modules.asistente import schemas as a
from modules.asistente import service

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


def responder(datos, mensaje, enrutador=service.EnrutadorPorReglas()):
    return service.responder(datos, a.SolicitudMensaje(contexto=CTX, operaciones=[], mensaje=mensaje), enrutador)


@pytest.mark.parametrize("mensaje, agente", [
    ("¿Cómo está el mercado y la competencia?", "mercado"),
    ("¿Por qué el forecast da eso?", "forecast"),
    ("Fija la participación de Marca A en 18 %", "participacion"),
    ("¿Es viable la participación de Marca A?", "viabilidad"),
    ("Sugiere la cobertura de Marca B", "cobertura"),
    ("Marcas foco: Marca A en 6000, total línea 15000", "marcas_foco"),
    ("Llenado de piscina de Marca B en marzo por 50", "eventos"),
    ("hola", "ayuda"),
])
def test_rn_97_el_orquestador_pasa_cada_mensaje_a_su_agente_y_lo_dice(datos_plan, mensaje, agente):
    assert responder(datos_plan, mensaje).agente == agente


class EnrutadorFijo:
    def __init__(self, agente):
        self.agente = agente

    def elegir(self, texto):
        return self.agente


def test_el_enrutador_se_reemplaza_sin_tocar_los_agentes(datos_plan):
    r = responder(datos_plan, "cualquier cosa", EnrutadorFijo("forecast"))

    assert r.agente == "forecast"
    assert r.graficos[0].vista == "plan_vs_forecast"


def test_un_agente_inexistente_responde_la_ayuda(datos_plan, caplog):
    r = responder(datos_plan, "fija la participación de Marca A en 18 %", EnrutadorFijo("borrar_plan"))

    assert (r.agente, r.propuesta) == ("ayuda", None)
    assert "borrar_plan" in caplog.text
