import logging
from typing import Optional

from fastapi import Depends, HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from auth.jwt_handler import verify_token
from auth.roles import ROLES_APP
from common.audit import set_current_audit_user
from core.config import settings

logger = logging.getLogger(__name__)

# auto_error=False: sin token FastAPI respondería 403; la dependencia responde 401 con ApiResponse.
security = HTTPBearer(auto_error=False)


def usuario_simulado() -> dict:
    roles = [r.strip() for r in settings.BE_AUTH_DISABLED_ROLES.split(",") if r.strip()] or list(ROLES_APP)
    return {
        "sub": "00000000-0000-0000-0000-000000000000",
        "username": f"{roles[0].split('.')[-1]} (simulado)" if len(roles) == 1 else "Usuario simulado",
        "email": None,
        "roles": roles,
    }


async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
) -> dict:
    if settings.BE_AUTH_DISABLED:
        user_info = usuario_simulado()
    elif not credentials:
        logger.warning("401 sin token: %s %s", request.method, request.url.path)
        raise HTTPException(status_code=401, detail="Falta el token de autorización Bearer en los encabezados.")
    else:
        try:
            user_info = await verify_token(credentials.credentials)
        except Exception as e:
            logger.warning("401 token rechazado: %s %s: %s", request.method, request.url.path, e)
            raise HTTPException(status_code=401, detail="Token de autorización inválido o vencido.")
    # Debe ser async: el contexto que fija aquí lo heredan el endpoint y su sesión de base, donde AuditableBase lo lee.
    set_current_audit_user(user_info["username"])
    request.state.user = user_info
    return user_info


def exige_rol(*permitidos: str):
    def verificar(request: Request, usuario: dict = Depends(get_current_user)) -> dict:
        if not set(usuario.get("roles") or []) & set(permitidos):
            logger.warning(
                "403 %s sin %s (el token trae: %s): %s %s", usuario.get("sub"), ", ".join(permitidos),
                ", ".join(usuario.get("roles") or []) or "ningún rol", request.method, request.url.path,
            )
            raise HTTPException(status_code=403, detail="No tiene permiso para esta operación.")
        return usuario

    return verificar
