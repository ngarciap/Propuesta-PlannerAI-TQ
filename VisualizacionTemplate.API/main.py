import asyncio
import logging
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from starlette.exceptions import HTTPException
from starlette.middleware.base import BaseHTTPMiddleware

from slowapi.errors import RateLimitExceeded

from core.config import settings
from core.limites import MENSAJE_429, limite_general, limiter
from core.database import SessionLocal, hay_base
from core.migraciones import migrar
from modules.healthcheck.router import router as healthcheck_router
from modules.cargue.memoria import SinDatos
from modules.cargue.router import router as cargue_router
from modules.configuracion.service import leer_base
from modules.planeacion.conversion import convertir
from modules.planeacion.router import router as planeacion_router
from modules.asistente.router import router as asistente_router
from modules.herramientas.router import router as herramientas_router
from modules.configuracion.router import router as configuracion_router
from modules.mer.router import router as mer_router

logger = logging.getLogger(__name__)


def _convertir_guardados() -> None:
    with SessionLocal() as db:
        try:
            datos = leer_base(db)
        except SinDatos as e:
            logger.warning("%s No se revisaron los planes ni los chats guardados.", e)
            return
        if convertidos := convertir(db, datos):
            logger.info("Planes y chats a los que se les completó el mercado: %s", convertidos)


@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI):
    """La falla de la migración no se captura: un proceso con el esquema a medias no debe atender."""
    if hay_base():
        await asyncio.to_thread(migrar)
        await asyncio.to_thread(_convertir_guardados)
        logger.info("Base de datos en la última migración")
    yield


RUTAS_DOCS = ("/api/docs", "/api/redoc")
CABECERAS_SEGURIDAD = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
}

app = FastAPI(
    title="Propuesta-PlannerAI-TQ Backend",
    description="API REST Base para nuevos desarrollos de ERPTQ (FastAPI & Python).",
    version="1.0",
    docs_url=RUTAS_DOCS[0] if settings.BE_DOCS_PUBLICOS else None,
    redoc_url=RUTAS_DOCS[1] if settings.BE_DOCS_PUBLICOS else None,
    openapi_url="/api/openapi.json" if settings.BE_DOCS_PUBLICOS else None,
    lifespan=ciclo_de_vida,
    dependencies=[Depends(limite_general)],
)
app.state.limiter = limiter


class ErroresMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        try:
            return await call_next(request)
        except Exception as exc:
            if not (request.url.path.startswith("/.well-known/") or "favicon" in request.url.path):
                logger.error("Error no controlado en %s %s", request.method, request.url.path, exc_info=exc)
            return JSONResponse(status_code=500, content={"data": None, "message": "Error interno del servidor", "success": False})


class CabecerasSeguridadMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.update(CABECERAS_SEGURIDAD)
        if not request.url.path.startswith(RUTAS_DOCS):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
        return response


# ErroresMiddleware se agrega antes que CORS para quedar dentro de él: sin sus cabeceras, el navegador vería un 500 como error de CORS.
app.add_middleware(ErroresMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)
app.add_middleware(CabecerasSeguridadMiddleware)

@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "data": None,
            "message": exc.detail,
            "success": False
        },
        headers=exc.headers,
    )

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        loc = " -> ".join(str(x) for x in error.get("loc", []))
        msg = error.get("msg", "Error de validación")
        errors.append(f"{loc}: {msg}")
    
    message = ", ".join(errors) if errors else "Error de validación"
    return JSONResponse(
        status_code=400,
        content={
            "data": None,
            "message": message,
            "success": False
        }
    )

@app.exception_handler(RateLimitExceeded)
async def limite_excedido(request: Request, exc: RateLimitExceeded):
    logger.warning("429 límite %s: %s %s", exc.detail, request.method, request.url.path)
    return JSONResponse(
        status_code=429,
        content={"data": None, "message": MENSAJE_429, "success": False},
    )

app.include_router(healthcheck_router, prefix="/api")
app.include_router(cargue_router, prefix="/api")
app.include_router(planeacion_router, prefix="/api")
app.include_router(asistente_router, prefix="/api")
app.include_router(herramientas_router, prefix="/api")
app.include_router(configuracion_router, prefix="/api")
app.include_router(mer_router, prefix="/api")

@app.get("/health", tags=["Health"])
def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=settings.BE_PORT)
