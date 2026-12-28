import logging

from fastapi import HTTPException, Request
from limits import parse
from slowapi import Limiter

from core.config import settings

logger = logging.getLogger(__name__)

MENSAJE_429 = "Demasiadas solicitudes: intente de nuevo en un momento."


def ip_cliente(request: Request) -> str:
    # Solo es confiable el último valor, que agrega App Service (a veces «ip:puerto»); los anteriores los escribe el cliente.
    reenviada = request.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
    if reenviada.count(":") == 1:
        reenviada = reenviada.split(":")[0]
    return reenviada or (request.client.host if request.client else "desconocida")


limiter = Limiter(key_func=ip_cliente)
_limite_general = parse(settings.BE_LIMITE_GENERAL)


def limite_general(request: Request) -> None:
    """Es dependencia global porque SlowAPIMiddleware no limita las rutas de routers incluidos (FastAPI 0.143)."""
    if not limiter.limiter.hit(_limite_general, "general", ip_cliente(request)):
        logger.warning("429 límite %s: %s %s", settings.BE_LIMITE_GENERAL, request.method, request.url.path)
        raise HTTPException(status_code=429, detail=MENSAJE_429)
