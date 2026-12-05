import pytest

from main import app

OPERACIONES_PUBLICAS = {"GET /api/HealthCheck/ping"}

OPERACIONES_API = {
    f"{metodo.upper()} {ruta}": operacion
    for ruta, operaciones in app.openapi()["paths"].items()
    if ruta.startswith("/api/")
    for metodo, operacion in operaciones.items()
}


@pytest.mark.parametrize("nombre", sorted(OPERACIONES_API))
def test_operacion_api_exige_bearer_salvo_publicas(nombre):
    protegida = {"HTTPBearer": []} in OPERACIONES_API[nombre].get("security", [])

    assert protegida != (nombre in OPERACIONES_PUBLICAS)
