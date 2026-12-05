import pytest

from core.config import Settings


@pytest.mark.parametrize("valor", [None, "#{BE_AUTH_DISABLED}#", "", "no"], ids=["sin_variable", "marcador", "vacia", "otro_texto"])
def test_la_autenticacion_solo_se_desactiva_con_true_explicito(monkeypatch, valor):
    monkeypatch.delenv("BE_AUTH_DISABLED", raising=False)
    if valor is not None:
        monkeypatch.setenv("BE_AUTH_DISABLED", valor)

    assert Settings(_env_file=None).BE_AUTH_DISABLED is False


@pytest.mark.parametrize("valor", [None, "#{BE_DB_ENCRYPT}#", ""], ids=["sin_variable", "marcador", "vacia"])
def test_sin_configurar_la_base_se_cifra_y_valida_el_certificado(monkeypatch, valor):
    for nombre in ("BE_DB_ENCRYPT", "BE_DB_TRUST_CERT"):
        monkeypatch.delenv(nombre, raising=False)
        if valor is not None:
            monkeypatch.setenv(nombre, valor)

    configuracion = Settings(_env_file=None)

    assert (configuracion.BE_DB_ENCRYPT, configuracion.BE_DB_TRUST_CERT) == (True, False)


def test_true_desactiva_la_autenticacion(monkeypatch):
    monkeypatch.setenv("BE_AUTH_DISABLED", "true")

    assert Settings(_env_file=None).BE_AUTH_DISABLED is True
