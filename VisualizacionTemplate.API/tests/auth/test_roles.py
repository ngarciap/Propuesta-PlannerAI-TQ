import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from auth.jwt_bearer import exige_rol, usuario_simulado
from auth.roles import ADMINISTRADOR, PLANNER, ROLES_APP
from core.config import settings

app = FastAPI()


@app.get("/solo-administrador")
def solo_administrador(usuario: dict = Depends(exige_rol(ADMINISTRADOR))):
    return usuario["roles"]


@pytest.fixture
def cliente(monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED", True)
    return TestClient(app)


def test_sin_roles_simulados_el_usuario_de_desarrollo_tiene_todos(monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED_ROLES", "")

    assert usuario_simulado()["roles"] == list(ROLES_APP)


def test_los_roles_simulados_salen_de_la_variable_y_el_usuario_lleva_el_nombre_del_rol_sin_correo(monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED_ROLES", f" {PLANNER} , ")

    assert usuario_simulado() | {"sub": None} == {"sub": None, "username": "Planner (simulado)", "email": None, "roles": [PLANNER]}


def test_exige_rol_deja_pasar_al_rol_permitido(cliente, monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED_ROLES", ADMINISTRADOR)

    respuesta = cliente.get("/solo-administrador")

    assert respuesta.status_code == 200
    assert respuesta.json() == [ADMINISTRADOR]


def test_exige_rol_responde_403_a_otro_rol(cliente, monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED_ROLES", PLANNER)

    assert cliente.get("/solo-administrador").status_code == 403
