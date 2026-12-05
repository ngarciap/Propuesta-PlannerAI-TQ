from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from core.database import get_db
from core.response import ApiResponse
from auth import roles
from auth.jwt_bearer import exige_rol
from modules.healthcheck.schemas import HealthCheckResponse
from modules.healthcheck.service import HealthCheckService

router = APIRouter(prefix="/HealthCheck", tags=["HealthCheck"])

@router.get("/ping", response_model=ApiResponse[HealthCheckResponse])
def ping(db: Session = Depends(get_db)):
    """Ping público — verifica que el backend está en línea (sin autenticación)."""
    status = HealthCheckService.execute_ping(db=db)
    return ApiResponse.ok(data=status, message="Ping exitoso")

@router.get("/pingauth", response_model=ApiResponse[HealthCheckResponse])
def ping_auth(current_user: dict = Depends(exige_rol(roles.ADMINISTRADOR)), db: Session = Depends(get_db)):
    """Ping autenticado — valida conectividad end-to-end + JWT."""
    username = current_user.get("username", "unknown")
    status = HealthCheckService.execute_ping(db=db, authenticated_user=username)
    return ApiResponse.ok(data=status, message="Ping autenticado exitoso")
