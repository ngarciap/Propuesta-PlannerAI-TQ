import logging
import re
from datetime import datetime
from typing import Optional
from sqlalchemy import text
from sqlalchemy.orm import Session

from core.config import settings
from modules.healthcheck.models import HealthCheckStatus

logger = logging.getLogger(__name__)

CAUSAS_SQLSTATE = {
    "08001": "servidor inalcanzable o certificado rechazado (BE_DB_ENCRYPT, BE_DB_TRUST_CERT)",
    "08S01": "conexión interrumpida por la red",
    "28000": "usuario o contraseña rechazados",
    "42000": "base de datos inexistente o sin permiso",
    "HYT00": "tiempo de espera agotado",
    "IM002": "driver ODBC no instalado",
}


def _sqlstate(error: Exception) -> Optional[str]:
    argumentos = getattr(getattr(error, "orig", error), "args", ())
    if argumentos and isinstance(argumentos[0], str) and re.fullmatch(r"[0-9A-Z]{5}", argumentos[0]):
        return argumentos[0]
    return None


class HealthCheckService:

    @staticmethod
    def _error_db(db: Optional[Session]) -> Optional[str]:
        if not db:
            return "sin sesión de base de datos"
        try:
            db.execute(text("SELECT 1"))
            return None
        except Exception as e:
            logger.error("Error de conexión a la Base de Datos: %s", e)
            estado = _sqlstate(e)
            if estado is None:
                return "causa desconocida: ver el log del API"
            return f"{estado}: {CAUSAS_SQLSTATE.get(estado, 'ver el log del API')}"

    @staticmethod
    def execute_ping(db: Optional[Session] = None, authenticated_user: Optional[str] = None) -> HealthCheckStatus:
        is_mock_mode = settings.BE_USE_MOCK == "BACK_MOCK"
        error_db = None if is_mock_mode else HealthCheckService._error_db(db)

        if authenticated_user:
            message = f"Ping autenticado. Usuario: {authenticated_user}"
        else:
            message = "Ping público exitoso"

        return HealthCheckStatus(
            timestamp=datetime.now(),
            mode=settings.BE_USE_MOCK if authenticated_user else None,
            authDisabled=settings.BE_AUTH_DISABLED if authenticated_user else None,
            dbConnected=not is_mock_mode and error_db is None,
            dbError=error_db if authenticated_user else None,
            message=message
        )
