import os

# main arma la app al importarse: documentación y CORS no deben depender del .env.local de quien corre las pruebas.
os.environ["BE_DOCS_PUBLICOS"] = "false"
os.environ["BE_CORS_ORIGIN"] = "http://localhost:4200"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from auth import roles
from auth.jwt_bearer import get_current_user
from core.config import settings
from core.database import get_db
from core.limites import limiter
from main import app

USUARIO_PRUEBA = {
    "sub": "11111111-1111-1111-1111-111111111111",
    "username": "usuario.prueba",
    "email": "usuario.prueba@tq.com.co",
    "roles": [roles.PLANNER],
}


@pytest.fixture(autouse=True)
def limites_en_cero():
    limiter.reset()


def pytest_collection_modifyitems(items):
    for item in items:
        if item.get_closest_marker("integracion"):
            item.user_properties.append(("suite", "integracion"))


@pytest.fixture
def cliente():
    """Sin `with`: el ciclo de vida no corre, así que las pruebas unitarias no migran ni se conectan a la base."""
    app.dependency_overrides[get_current_user] = lambda: USUARIO_PRUEBA
    app.dependency_overrides[get_db] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def cliente_admin():
    app.dependency_overrides[get_current_user] = lambda: {**USUARIO_PRUEBA, "roles": [roles.ADMINISTRADOR]}
    app.dependency_overrides[get_db] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def cliente_anonimo(monkeypatch):
    monkeypatch.setattr(settings, "BE_AUTH_DISABLED", False)
    app.dependency_overrides[get_db] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture(scope="session")
def motor_bd():
    from core.database import engine
    from core.migraciones import migrar

    if engine is None:
        pytest.skip("Las pruebas de integración requieren BE_USE_MOCK=BACK_DB")
    migrar()
    return engine


@pytest.fixture
def sesion_bd(motor_bd):
    """Cada prueba corre dentro de una transacción que se revierte; los `commit` del service solo cierran un savepoint."""
    with motor_bd.connect() as conexion:
        transaccion = conexion.begin()
        sesion = Session(bind=conexion, join_transaction_mode="create_savepoint")
        try:
            yield sesion
        finally:
            sesion.close()
            transaccion.rollback()


@pytest.fixture
def cliente_bd(cliente, sesion_bd):
    app.dependency_overrides[get_db] = lambda: sesion_bd
    return cliente
