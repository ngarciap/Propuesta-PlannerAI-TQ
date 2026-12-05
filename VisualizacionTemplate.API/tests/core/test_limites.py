import pytest
from limits import parse

from core import limites

RUTA_DE_ROUTER = "/api/HealthCheck/ping"


@pytest.fixture(autouse=True)
def tres_por_minuto(monkeypatch):
    monkeypatch.setattr(limites, "_limite_general", parse("3/minute"))


def estados(cliente, ruta: str, reenviadas: list[str]) -> list[int]:
    return [cliente.get(ruta, headers={"X-Forwarded-For": ip}).status_code for ip in reenviadas]


def test_el_limite_general_aplica_a_las_rutas_de_un_router(cliente):
    respuestas = estados(cliente, RUTA_DE_ROUTER, ["203.0.113.7"] * 4)

    assert respuestas == [200, 200, 200, 429]


def test_el_429_responde_con_api_response(cliente):
    estados(cliente, RUTA_DE_ROUTER, ["203.0.113.7"] * 3)

    respuesta = cliente.get(RUTA_DE_ROUTER, headers={"X-Forwarded-For": "203.0.113.7"})

    assert respuesta.json() == {"data": None, "message": limites.MENSAJE_429, "success": False}


def test_el_limite_aplica_tambien_a_las_rutas_del_app(cliente):
    assert estados(cliente, "/health", ["203.0.113.7"] * 4)[-1] == 429


def test_falsear_el_primer_valor_de_x_forwarded_for_no_evade_el_limite(cliente):
    falseadas = [f"198.51.100.{i}, 203.0.113.7:51234" for i in range(4)]

    assert estados(cliente, RUTA_DE_ROUTER, falseadas)[-1] == 429


def test_cada_ip_cliente_tiene_su_propio_contador(cliente):
    estados(cliente, RUTA_DE_ROUTER, ["203.0.113.7"] * 3)

    assert estados(cliente, RUTA_DE_ROUTER, ["203.0.113.8"]) == [200]
