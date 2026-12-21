import pytest

from core.config import settings
from core.database import _valor_odbc, cadena_conexion, hay_base


@pytest.mark.parametrize("valor,esperado", [
    ("clave", "{clave}"),
    ("a;b=c", "{a;b=c}"),
    ("con}llave", "{con}}llave}"),
], ids=["simple", "punto_y_coma", "llave_de_cierre"])
def test_valor_odbc_no_rompe_la_cadena_de_conexion(valor, esperado):
    assert _valor_odbc(valor) == esperado


@pytest.fixture
def conexion(monkeypatch):
    for nombre, valor in {"BE_DB_HOST": "srv", "BE_DB_PORT": 1433, "BE_DB_NAME": "base", "BE_DB_USER": "app",
                          "BE_DB_PASS": "a+b;c", "BE_DB_ENCRYPT": True, "BE_DB_TRUST_CERT": False}.items():
        monkeypatch.setattr(settings, nombre, valor)


def test_por_defecto_cifra_y_valida_el_certificado_del_servidor(conexion):
    cadena = cadena_conexion()

    assert "Encrypt=yes" in cadena and "TrustServerCertificate=no" in cadena
    assert "PWD={a+b;c}" in cadena


def test_encrypt_false_se_envia_explicito_porque_el_driver_18_cifra_por_defecto(conexion, monkeypatch):
    monkeypatch.setattr(settings, "BE_DB_ENCRYPT", False)
    monkeypatch.setattr(settings, "BE_DB_TRUST_CERT", True)

    assert "Encrypt=no" in cadena_conexion() and "TrustServerCertificate=yes" in cadena_conexion()


def test_otra_base_en_el_mismo_servidor(conexion):
    assert "DATABASE={master}" in cadena_conexion("master")


@pytest.mark.parametrize("modo,base,esperado", [
    ("BACK_DB", "", True),
    ("BACK_MOCK", "planner", True),
    ("BACK_MOCK", "", False),
], ids=["desa", "mock_con_base", "mock_sin_base"])
def test_hay_base_en_desa_o_en_mock_con_base_configurada(monkeypatch, modo, base, esperado):
    monkeypatch.setattr(settings, "BE_USE_MOCK", modo)
    monkeypatch.setattr(settings, "BE_DB_NAME", base)

    assert hay_base() is esperado
