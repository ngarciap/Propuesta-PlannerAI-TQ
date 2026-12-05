from types import SimpleNamespace

from core.config import settings
from core.database import get_db
from main import app


def test_ping_responde_sin_token(cliente_anonimo):
    respuesta = cliente_anonimo.get("/api/HealthCheck/ping")

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    assert cuerpo["success"] is True
    assert cuerpo["data"]["message"] == "Ping público exitoso"


def test_health_publico_solo_dice_el_estado(cliente_anonimo):
    assert cliente_anonimo.get("/health").json() == {"status": "healthy"}


def test_pingauth_rechaza_sin_token(cliente_anonimo):
    respuesta = cliente_anonimo.get("/api/HealthCheck/pingauth")

    assert respuesta.status_code == 401
    assert respuesta.json() == {
        "data": None,
        "message": "Falta el token de autorización Bearer en los encabezados.",
        "success": False,
    }


def test_pingauth_identifica_al_administrador(cliente_admin):
    respuesta = cliente_admin.get("/api/HealthCheck/pingauth")

    assert respuesta.status_code == 200
    assert respuesta.json()["data"]["message"] == "Ping autenticado. Usuario: usuario.prueba"


def test_pingauth_es_solo_del_administrador_como_su_pantalla(cliente):
    assert cliente.get("/api/HealthCheck/pingauth").status_code == 403


def test_ping_consulta_la_base_en_modo_bd(cliente_admin, monkeypatch):
    consultas = []
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_DB")
    app.dependency_overrides[get_db] = lambda: SimpleNamespace(execute=consultas.append)

    for ruta in ("/api/HealthCheck/ping", "/api/HealthCheck/pingauth"):
        assert cliente_admin.get(ruta).json()["data"]["dbConnected"] is True

    assert len(consultas) == 2
