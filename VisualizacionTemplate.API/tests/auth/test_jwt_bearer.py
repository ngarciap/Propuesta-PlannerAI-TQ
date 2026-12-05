import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from auth import jwt_bearer, roles
from auth.jwt_handler import TokenInvalido
from common.audit import get_current_audit_user

IDENTIDAD = {"sub": "abc", "username": "ana@tq.com.co", "email": "ana@tq.com.co", "roles": [roles.ADMINISTRADOR]}


@pytest.fixture
def validador(monkeypatch):
    recibidos = []

    async def verificar(token):
        recibidos.append(token)
        if token != "token-firmado":
            raise TokenInvalido("firma inválida")
        return IDENTIDAD

    monkeypatch.setattr(jwt_bearer, "verify_token", verificar)
    return recibidos


def test_token_valido_identifica_al_usuario_y_se_verifica_una_vez(cliente_anonimo, validador):
    respuesta = cliente_anonimo.get("/api/HealthCheck/pingauth", headers={"Authorization": "Bearer token-firmado"})

    assert respuesta.status_code == 200
    assert respuesta.json()["data"]["message"] == "Ping autenticado. Usuario: ana@tq.com.co"
    assert validador == ["token-firmado"]


def test_el_usuario_del_token_queda_como_usuario_de_auditoria_del_endpoint(cliente_anonimo, validador):
    app = FastAPI()

    @app.get("/sincrono")
    def sincrono(_usuario: dict = Depends(jwt_bearer.get_current_user)):
        return get_current_audit_user()

    @app.get("/asincrono")
    async def asincrono(_usuario: dict = Depends(jwt_bearer.get_current_user)):
        return get_current_audit_user()

    cliente = TestClient(app)
    encabezados = {"Authorization": "Bearer token-firmado"}

    assert cliente.get("/sincrono", headers=encabezados).json() == "ana@tq.com.co"
    assert cliente.get("/asincrono", headers=encabezados).json() == "ana@tq.com.co"


def test_token_invalido_responde_401(cliente_anonimo, validador):
    respuesta = cliente_anonimo.get("/api/HealthCheck/pingauth", headers={"Authorization": "Bearer token-alterado"})

    assert respuesta.status_code == 401
    assert respuesta.json()["message"] == "Token de autorización inválido o vencido."


def test_el_rechazo_queda_en_el_log_con_su_causa_y_el_cliente_no_la_ve(cliente_anonimo, validador, caplog):
    respuesta = cliente_anonimo.get("/api/HealthCheck/pingauth", headers={"Authorization": "Bearer token-alterado"})

    assert "firma inválida" not in respuesta.text
    assert any("401 token rechazado" in r.message and "firma inválida" in r.message for r in caplog.records)


def test_el_403_registra_los_roles_que_si_traia_el_token(cliente_anonimo, validador, caplog, monkeypatch):
    monkeypatch.setitem(IDENTIDAD, "roles", [roles.USUARIO])

    respuesta = cliente_anonimo.get("/api/HealthCheck/pingauth", headers={"Authorization": "Bearer token-firmado"})

    assert respuesta.status_code == 403
    assert any(f"sin {roles.ADMINISTRADOR} (el token trae: {roles.USUARIO})" in r.getMessage() for r in caplog.records)
