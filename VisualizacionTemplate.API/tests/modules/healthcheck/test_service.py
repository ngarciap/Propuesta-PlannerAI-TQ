from types import SimpleNamespace

from sqlalchemy.exc import DBAPIError

from core.config import settings
from modules.healthcheck.service import HealthCheckService


def _sesion(falla: Exception | None = None):
    def ejecutar(_consulta):
        if falla:
            raise falla

    return SimpleNamespace(execute=ejecutar)


def test_en_modo_bd_reporta_la_conexion(monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_DB")

    assert HealthCheckService.execute_ping(db=_sesion()).dbConnected is True
    assert HealthCheckService.execute_ping(db=_sesion(OSError("sin red"))).dbConnected is False
    assert HealthCheckService.execute_ping(db=None).dbConnected is False


def test_el_ping_autenticado_explica_la_falla_de_conexion_sin_el_texto_del_error(monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_DB")
    falla = DBAPIError("SELECT 1", None, Exception("08001", "[Microsoft] SSL Provider: certificate chain secreto"))

    autenticado = HealthCheckService.execute_ping(db=_sesion(falla), authenticated_user="ana")
    publico = HealthCheckService.execute_ping(db=_sesion(falla))

    assert autenticado.dbError.startswith("08001: servidor inalcanzable o certificado rechazado")
    assert "secreto" not in autenticado.dbError
    assert publico.dbError is None
    assert HealthCheckService.execute_ping(db=_sesion(OSError("texto libre")), authenticated_user="ana").dbError == (
        "causa desconocida: ver el log del API"
    )
    assert HealthCheckService.execute_ping(db=_sesion(), authenticated_user="ana").dbError is None


def test_en_modo_mock_no_consulta_la_base(monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")

    estado = HealthCheckService.execute_ping(db=_sesion(AssertionError("no debía consultar")), authenticated_user="ana")

    assert (estado.mode, estado.dbConnected) == ("BACK_MOCK", False)


def test_el_ping_publico_no_revela_el_modo_ni_la_autenticacion():
    estado = HealthCheckService.execute_ping(db=None)

    assert (estado.mode, estado.authDisabled) == (None, None)
