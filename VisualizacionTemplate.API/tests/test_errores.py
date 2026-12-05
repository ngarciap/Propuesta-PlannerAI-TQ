import pytest

from core.config import settings
from modules.healthcheck.service import HealthCheckService


@pytest.mark.parametrize("metodo,ruta,status,mensaje", [
    ("get", "/api/NoExiste", 404, "Not Found"),
    ("post", "/api/HealthCheck/ping", 405, "Method Not Allowed"),
])
def test_errores_de_enrutamiento_responden_api_response(cliente, metodo, ruta, status, mensaje):
    respuesta = getattr(cliente, metodo)(ruta)

    assert respuesta.status_code == status
    assert respuesta.json() == {"data": None, "message": mensaje, "success": False}


def test_metodo_no_permitido_conserva_el_encabezado_allow(cliente):
    assert cliente.post("/api/HealthCheck/ping").headers["allow"] == "GET"


def test_error_de_validacion_responde_400_con_el_campo(cliente_admin, monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")

    respuesta = cliente_admin.post("/api/ParquetUpload/cargar-base")

    assert respuesta.status_code == 400
    assert respuesta.json() == {"data": None, "message": "body -> archivo: Field required", "success": False}


def test_un_error_no_controlado_responde_500_con_las_cabeceras_de_cors(cliente, monkeypatch):
    def fallar(*_args, **_kwargs):
        raise RuntimeError("detalle interno")

    monkeypatch.setattr(HealthCheckService, "execute_ping", fallar)

    respuesta = cliente.get("/api/HealthCheck/ping", headers={"Origin": "http://localhost:4200"})

    assert respuesta.status_code == 500
    assert respuesta.json() == {"data": None, "message": "Error interno del servidor", "success": False}
    assert respuesta.headers["access-control-allow-origin"] == "http://localhost:4200"


def test_toda_respuesta_lleva_las_cabeceras_de_seguridad(cliente):
    cabeceras = cliente.get("/api/HealthCheck/ping").headers

    assert cabeceras["x-content-type-options"] == "nosniff"
    assert cabeceras["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in cabeceras["content-security-policy"]


def test_la_documentacion_del_api_no_es_publica_por_defecto(cliente):
    assert cliente.get("/api/docs").status_code == 404
    assert cliente.get("/api/openapi.json").status_code == 404
