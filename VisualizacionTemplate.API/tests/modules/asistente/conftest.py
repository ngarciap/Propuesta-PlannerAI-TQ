from types import SimpleNamespace

import pytest

from auth.roles import PLANNER
from modules.asistente import schemas as a
from modules.asistente import service

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


class ClienteFalso:
    """Un guion por agente: cada elemento es la lista de llamadas (herramienta, parámetros) de una respuesta, o una excepción."""

    def __init__(self, **guiones):
        self.guiones, self.pedidos = {k: list(v) for k, v in guiones.items()}, []
        self.messages = SimpleNamespace(create=self._crear)

    def _crear(self, **pedido):
        agente = next(n for n in service.SISTEMA if pedido["system"].startswith(service.SISTEMA[n]))
        self.pedidos.append((agente, pedido))
        respuesta = self.guiones[agente].pop(0)
        if isinstance(respuesta, Exception):
            raise respuesta
        bloques = [SimpleNamespace(type="tool_use", id=f"t{i}", name=n, input=p) for i, (n, p) in enumerate(respuesta)]
        return SimpleNamespace(content=bloques or [SimpleNamespace(type="text", text="Bogotá es la capital")],
                               stop_reason="tool_use" if bloques else "end_turn")

    def de(self, agente):
        return [p for n, p in self.pedidos if n == agente]


@pytest.fixture
def cliente_falso():
    return ClienteFalso


@pytest.fixture
def conversar(datos_plan):
    """Un turno completo: sin guion del orquestador, delega en los agentes que traen llamadas."""

    def _conversar(mensaje, planificador=None, analista=None, orquestador=None, continua=False, datos=None, cliente=None, roles=None, **solicitud):
        delegadas = [(f"delegar_{n}", {"continua": continua}) for n, g in (("analista", analista), ("planificador", planificador)) if g]
        falso = cliente or ClienteFalso(orquestador=[orquestador or delegadas], analista=[analista], planificador=[planificador])
        contexto = {**CTX, **solicitud.pop("contexto", {})}
        respuesta = service.responder(datos_plan if datos is None else datos, a.SolicitudMensaje(contexto=contexto, mensaje=mensaje, **solicitud),
                                      cliente=falso, modelo="modelo-x", roles=roles or [PLANNER])
        return respuesta, falso

    return _conversar
