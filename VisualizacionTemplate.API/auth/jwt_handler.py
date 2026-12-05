import asyncio
import hashlib
import logging
import time
from typing import Any, Dict, Optional

import httpx
import jwt

from core.config import settings

logger = logging.getLogger(__name__)

VIGENCIA_JWKS_S = 3600
ENTRE_RECARGAS_JWKS_S = 60
MAX_USERINFO_CACHE = 1000

_jwks_cache: Optional[Dict[str, Any]] = None
_jwks_leido_en = 0.0
_userinfo_uri_cache: Optional[str] = None
_userinfo_cache: Dict[str, tuple] = {}
# El lock se crea al primer uso: asyncio.Lock() en el import no tendría event loop.
_jwks_lock: Optional[asyncio.Lock] = None


class TokenInvalido(Exception):
    pass


def _get_jwks_lock() -> asyncio.Lock:
    global _jwks_lock
    if _jwks_lock is None:
        _jwks_lock = asyncio.Lock()
    return _jwks_lock


def _jwks_sirve(recargar: bool) -> bool:
    # Un kid desconocido lo puede inventar cualquiera: forzar la recarga en cada uno descargaría el JWKS en cada petición.
    edad_maxima = ENTRE_RECARGAS_JWKS_S if recargar else VIGENCIA_JWKS_S
    return _jwks_cache is not None and time.monotonic() - _jwks_leido_en < edad_maxima


async def get_jwks(recargar: bool = False) -> Dict[str, Any]:
    global _jwks_cache, _jwks_leido_en
    if _jwks_sirve(recargar):
        return _jwks_cache

    async with _get_jwks_lock():
        if _jwks_sirve(recargar):
            return _jwks_cache
        if not settings.BE_JWKS_URI:
            raise TokenInvalido("BE_JWKS_URI no está configurado")
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.get(settings.BE_JWKS_URI)
                response.raise_for_status()
                _jwks_cache, _jwks_leido_en = response.json(), time.monotonic()
                return _jwks_cache
        except Exception as e:
            logger.error("Error al descargar llaves JWKS desde %s: %s", settings.BE_JWKS_URI, e)
            raise


def _llave(jwks: Dict[str, Any], kid: str) -> Optional[Dict[str, Any]]:
    return next((k for k in jwks.get("keys", []) if k.get("kid") == kid), None)


def _roles(claims: Dict[str, Any]) -> list:
    crudos = claims.get("role") or claims.get("roles") or []
    return [crudos] if isinstance(crudos, str) else list(crudos)


async def _userinfo_uri() -> str:
    global _userinfo_uri_cache
    if _userinfo_uri_cache is None:
        async with httpx.AsyncClient(timeout=10.0) as client:
            respuesta = await client.get(f"{settings.BE_JWT_ISSUER.rstrip('/')}/.well-known/openid-configuration")
            respuesta.raise_for_status()
            _userinfo_uri_cache = respuesta.json()["userinfo_endpoint"]
    return _userinfo_uri_cache


async def _userinfo(token: str, sub: Optional[str], vence: float) -> Dict[str, Any]:
    llave = hashlib.sha256(token.encode()).hexdigest()
    ahora = time.time()
    guardado = _userinfo_cache.get(llave)
    if guardado and guardado[1] > ahora:
        return guardado[0]
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            respuesta = await client.get(await _userinfo_uri(), headers={"Authorization": f"Bearer {token}"})
            respuesta.raise_for_status()
            claims = respuesta.json()
    except Exception as e:
        logger.warning("No se pudieron leer los roles de userinfo: %s", e)
        return {}
    if not sub or claims.get("sub") != sub:
        logger.warning("userinfo respondió por un sujeto distinto al del token: se descarta")
        return {}
    for vencida in [k for k, (_, hasta) in _userinfo_cache.items() if hasta <= ahora]:
        del _userinfo_cache[vencida]
    if len(_userinfo_cache) >= MAX_USERINFO_CACHE:
        _userinfo_cache.clear()
    _userinfo_cache[llave] = (claims, vence)
    return claims


async def verify_token(token: str) -> Dict[str, Any]:
    if not settings.BE_JWT_ISSUER or not (settings.BE_JWT_AUDIENCE or settings.BE_JWT_CLIENT_ID):
        raise TokenInvalido("BE_JWT_ISSUER y BE_JWT_AUDIENCE o BE_JWT_CLIENT_ID son obligatorias con la autenticación activa")
    try:
        kid = jwt.get_unverified_header(token).get("kid")
        if not kid:
            raise TokenInvalido("el token no trae 'kid' en su encabezado")
        llave = _llave(await get_jwks(), kid) or _llave(await get_jwks(recargar=True), kid)
        if not llave:
            raise TokenInvalido(f"no hay llave pública con kid {kid}")
        payload = jwt.decode(
            token,
            jwt.PyJWK(llave).key,
            algorithms=["RS256"],
            audience=settings.BE_JWT_AUDIENCE or None,
            issuer=settings.BE_JWT_ISSUER,
            options={"verify_aud": bool(settings.BE_JWT_AUDIENCE), "require": ["exp", "iss"]},
        )
    except jwt.PyJWTError as e:
        raise TokenInvalido(str(e)) from e
    if settings.BE_JWT_CLIENT_ID and payload.get("client_id") != settings.BE_JWT_CLIENT_ID:
        raise TokenInvalido("el token es de otra aplicación (client_id)")
    # El scope 'roles' es de identidad: IdentityServer pone 'role' en el id token y en userinfo, no en el access token.
    if not _roles(payload):
        payload = {**await _userinfo(token, payload.get("sub"), payload["exp"]), **payload}

    username = (
        payload.get("email") or
        payload.get("unique_name") or
        payload.get("preferred_username") or
        payload.get("upn") or
        payload.get("sub") or
        "system"
    )
    return {
        "sub": payload.get("sub"),
        "username": username,
        "email": payload.get("email") or payload.get("upn") or None,
        "roles": _roles(payload),
    }
