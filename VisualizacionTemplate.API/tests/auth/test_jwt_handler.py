import asyncio
import json
import time

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from jwt.algorithms import RSAAlgorithm

from auth import jwt_handler, roles
from auth.jwt_handler import TokenInvalido
from core.config import settings

KID = "llave-prueba"
AUDIENCIA = "api-plantilla"
CLIENTE = "cliente-web"
EMISOR = "https://identidad.tq.com.co"
_privada = rsa.generate_private_key(public_exponent=65537, key_size=2048)
JWKS = {"keys": [{**json.loads(RSAAlgorithm.to_jwk(_privada.public_key())), "kid": KID}]}
ClienteReal = httpx.AsyncClient


def simular_red(monkeypatch, responder) -> None:
    monkeypatch.setattr(jwt_handler.httpx, "AsyncClient", lambda **_: ClienteReal(transport=httpx.MockTransport(responder)))


def firmar(claims: dict, kid: str | None = KID) -> str:
    encabezado = {"kid": kid} if kid else {}
    base = {"exp": int(time.time()) + 300, "aud": AUDIENCIA, "iss": EMISOR}
    payload = {k: v for k, v in {**base, **claims}.items() if v is not None}
    return jwt.encode(payload, _privada, algorithm="RS256", headers=encabezado)


@pytest.fixture(autouse=True)
def jwks_conocido(monkeypatch):
    monkeypatch.setattr(jwt_handler, "_jwks_cache", JWKS)
    monkeypatch.setattr(jwt_handler, "_jwks_leido_en", time.monotonic())
    monkeypatch.setattr(jwt_handler, "_userinfo_uri_cache", None)
    monkeypatch.setattr(jwt_handler, "_userinfo_cache", {})
    simular_red(monkeypatch, lambda _: httpx.Response(503))
    monkeypatch.setattr(settings, "BE_JWT_AUDIENCE", AUDIENCIA)
    monkeypatch.setattr(settings, "BE_JWT_CLIENT_ID", None)
    monkeypatch.setattr(settings, "BE_JWT_ISSUER", EMISOR)


def verificar(token: str) -> dict:
    return asyncio.run(jwt_handler.verify_token(token))


def servir_jwks(monkeypatch, *respuestas: dict) -> list[str]:
    solicitudes = []
    pendientes = list(respuestas)

    def responder(solicitud: httpx.Request) -> httpx.Response:
        if solicitud.url.path != "/.well-known/jwks":
            return httpx.Response(503)
        solicitudes.append(str(solicitud.url))
        return httpx.Response(200, json=pendientes.pop(0) if len(pendientes) > 1 else pendientes[0])

    monkeypatch.setattr(settings, "BE_JWKS_URI", f"{EMISOR}/.well-known/jwks")
    simular_red(monkeypatch, responder)
    return solicitudes


def servir_identidad(monkeypatch, userinfo: dict | None) -> list[httpx.Request]:
    solicitudes = []

    def responder(solicitud: httpx.Request) -> httpx.Response:
        solicitudes.append(solicitud)
        if solicitud.url.path.endswith("/.well-known/openid-configuration"):
            return httpx.Response(200, json={"userinfo_endpoint": f"{EMISOR}/connect/userinfo"})
        return httpx.Response(200, json=userinfo) if userinfo is not None else httpx.Response(401)

    simular_red(monkeypatch, responder)
    return solicitudes


def test_sin_roles_en_el_token_los_lee_de_userinfo_una_vez_por_token(monkeypatch):
    solicitudes = servir_identidad(monkeypatch, {"sub": "abc", "email": "ana@tq.com.co", "role": [roles.ADMINISTRADOR]})
    token = firmar({"sub": "abc"})

    identidad = verificar(token)
    verificar(token)

    assert (identidad["username"], identidad["roles"]) == ("ana@tq.com.co", [roles.ADMINISTRADOR])
    userinfo = [s for s in solicitudes if s.url.path == "/connect/userinfo"]
    assert len(userinfo) == 1
    assert userinfo[0].headers["Authorization"] == f"Bearer {token}"


def test_los_claims_del_token_prevalecen_sobre_userinfo(monkeypatch):
    servir_identidad(monkeypatch, {"sub": "abc", "email": "otro@tq.com.co", "role": roles.PLANNER})

    identidad = verificar(firmar({"sub": "abc", "email": "ana@tq.com.co"}))

    assert (identidad["email"], identidad["roles"]) == ("ana@tq.com.co", [roles.PLANNER])


def test_descarta_userinfo_de_otro_sujeto(monkeypatch):
    servir_identidad(monkeypatch, {"sub": "otro", "role": roles.ADMINISTRADOR})

    assert verificar(firmar({"sub": "abc"}))["roles"] == []


def test_con_roles_en_el_token_no_consulta_userinfo(monkeypatch):
    solicitudes = servir_identidad(monkeypatch, {"role": roles.PLANNER})

    assert verificar(firmar({"sub": "abc", "role": roles.ADMINISTRADOR}))["roles"] == [roles.ADMINISTRADOR]
    assert solicitudes == []


def test_si_userinfo_falla_el_usuario_queda_sin_roles(monkeypatch):
    servir_identidad(monkeypatch, None)

    assert verificar(firmar({"sub": "abc"}))["roles"] == []


def test_token_valido_entrega_la_identidad():
    identidad = verificar(firmar({"sub": "abc", "email": "ana@tq.com.co", "role": roles.PLANNER}))

    assert identidad == {"sub": "abc", "username": "ana@tq.com.co", "email": "ana@tq.com.co", "roles": [roles.PLANNER]}


def test_sin_email_usa_preferred_username_y_roles_en_lista():
    identidad = verificar(firmar({"sub": "abc", "preferred_username": "ana", "roles": ["A", "B"]}))

    assert (identidad["username"], identidad["email"], identidad["roles"]) == ("ana", None, ["A", "B"])


@pytest.mark.parametrize("token", [
    firmar({"sub": "abc"}, kid=None),
    firmar({"sub": "abc", "exp": int(time.time()) - 10}),
    firmar({"sub": "abc", "aud": "otra-api"}),
    firmar({"sub": "abc", "iss": "https://otro-emisor"}),
    firmar({"sub": "abc", "exp": None}),
], ids=["sin_kid", "vencido", "otra_audiencia", "otro_emisor", "sin_vencimiento"])
def test_rechaza_token_invalido(token):
    with pytest.raises(TokenInvalido):
        verificar(token)


def test_sin_audiencia_configurada_el_client_id_ata_el_token_a_la_aplicacion(monkeypatch):
    monkeypatch.setattr(settings, "BE_JWT_AUDIENCE", None)
    monkeypatch.setattr(settings, "BE_JWT_CLIENT_ID", CLIENTE)

    assert verificar(firmar({"sub": "abc", "aud": None, "client_id": CLIENTE}))["sub"] == "abc"
    with pytest.raises(TokenInvalido, match="client_id"):
        verificar(firmar({"sub": "abc", "aud": None, "client_id": "otra-app"}))
    with pytest.raises(TokenInvalido, match="client_id"):
        verificar(firmar({"sub": "abc", "aud": None}))


def test_con_audiencia_y_client_id_se_validan_ambos(monkeypatch):
    monkeypatch.setattr(settings, "BE_JWT_CLIENT_ID", CLIENTE)

    assert verificar(firmar({"sub": "abc", "client_id": CLIENTE}))["sub"] == "abc"
    with pytest.raises(TokenInvalido):
        verificar(firmar({"sub": "abc", "aud": None, "client_id": CLIENTE}))


@pytest.mark.parametrize("vacias", [["BE_JWT_ISSUER"], ["BE_JWT_AUDIENCE", "BE_JWT_CLIENT_ID"]], ids=["sin_emisor", "sin_audiencia_ni_cliente"])
def test_con_la_autenticacion_activa_exige_emisor_y_audiencia_o_cliente(monkeypatch, vacias):
    for variable in vacias:
        monkeypatch.setattr(settings, variable, None)

    with pytest.raises(TokenInvalido, match="obligatorias"):
        verificar(firmar({"sub": "abc"}))


def leidas_hace(monkeypatch, segundos: float) -> None:
    monkeypatch.setattr(jwt_handler, "_jwks_leido_en", time.monotonic() - segundos)


def test_un_kid_desconocido_recarga_las_llaves_una_vez(monkeypatch):
    solicitudes = servir_jwks(monkeypatch, JWKS)
    leidas_hace(monkeypatch, jwt_handler.ENTRE_RECARGAS_JWKS_S + 1)

    with pytest.raises(TokenInvalido, match="otra-llave"):
        verificar(firmar({"sub": "abc"}, kid="otra-llave"))

    assert len(solicitudes) == 1


def test_kids_inventados_seguidos_no_descargan_las_llaves_en_cada_peticion(monkeypatch):
    solicitudes = servir_jwks(monkeypatch, JWKS)
    leidas_hace(monkeypatch, jwt_handler.ENTRE_RECARGAS_JWKS_S + 1)

    for i in range(20):
        with pytest.raises(TokenInvalido):
            verificar(firmar({"sub": "abc"}, kid=f"inventado-{i}"))

    assert len(solicitudes) == 1


def test_una_llave_rotada_se_toma_al_recargar(monkeypatch):
    nueva = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    rotadas = {"keys": [{**json.loads(RSAAlgorithm.to_jwk(nueva.public_key())), "kid": "llave-nueva"}]}
    servir_jwks(monkeypatch, rotadas)
    leidas_hace(monkeypatch, jwt_handler.ENTRE_RECARGAS_JWKS_S + 1)
    token = jwt.encode({"sub": "abc", "exp": int(time.time()) + 300, "aud": AUDIENCIA, "iss": EMISOR}, nueva,
                       algorithm="RS256", headers={"kid": "llave-nueva"})

    assert verificar(token)["sub"] == "abc"


def test_las_llaves_se_descargan_una_vez_mientras_estan_vigentes_y_de_nuevo_al_vencer(monkeypatch):
    solicitudes = servir_jwks(monkeypatch, JWKS)
    monkeypatch.setattr(jwt_handler, "_jwks_cache", None)

    asyncio.run(jwt_handler.get_jwks())
    asyncio.run(jwt_handler.get_jwks())
    leidas_hace(monkeypatch, jwt_handler.VIGENCIA_JWKS_S + 1)
    asyncio.run(jwt_handler.get_jwks())

    assert len(solicitudes) == 2


def test_no_desactiva_la_validacion_del_certificado(monkeypatch):
    opciones = {}

    def cliente(**recibidas):
        opciones.update(recibidas)
        return ClienteReal(transport=httpx.MockTransport(lambda _: httpx.Response(200, json=JWKS)))

    monkeypatch.setattr(jwt_handler, "_jwks_cache", None)
    monkeypatch.setattr(settings, "BE_JWKS_URI", f"{EMISOR}/.well-known/jwks")
    monkeypatch.setattr(jwt_handler.httpx, "AsyncClient", cliente)

    asyncio.run(jwt_handler.get_jwks())

    assert "verify" not in opciones


def test_sin_jwks_uri_no_puede_validar(monkeypatch):
    monkeypatch.setattr(jwt_handler, "_jwks_cache", None)
    monkeypatch.setattr(settings, "BE_JWKS_URI", None)

    with pytest.raises(TokenInvalido):
        asyncio.run(jwt_handler.get_jwks())
