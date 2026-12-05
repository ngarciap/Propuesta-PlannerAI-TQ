import logging

from fastapi import HTTPException, Request
from limits import parse
from slowapi import Limiter

from core.config import settings

logger = logging.getLogger(__name__)

MENSAJE_429 = "Demasiadas solicitudes: intente de nuevo en un momento."


def ip_cliente(request: Request) -> str:
    # App Service agrega al final de X-Forwarded-For la IP que le llegó (a veces «ip:puerto»); lo anterior lo escribe el cliente.
    reenviada = request.headers.get("X-Forwarded-For", "").split(",")[-1].strip()
    if reenviada.count(":") == 1:
        reenviada = reenviada.split(":")[0]
    return reenviada or (request.client.host if request.client else "desconocida")


limiter = Limiter(key_func=ip_cliente)
_limite_general = parse(settings.BE_LIMITE_GENERAL)


def limite_general(request: Request) -> None:
    """Dependencia global del app: SlowAPIMiddleware no ve las rutas de un router incluido en FastAPI 0.143 y no las limita."""
    if not limiter.limiter.hit(_limite_general, "general", ip_cliente(request)):
        logger.warning("429 límite %s: %s %s", settings.BE_LIMITE_GENERAL, request.method, request.url.path)
        raise HTTPException(status_code=429, detail=MENSAJE_429)
