from fastapi import APIRouter, Depends

from auth import roles
from auth.jwt_bearer import exige_rol
from core.response import ApiResponse
from modules.herramientas import service
from modules.herramientas.schemas import Catalogo

router = APIRouter(prefix="/Herramientas", tags=["Herramientas"], dependencies=[Depends(exige_rol(roles.PLANNER))])


@router.get("/catalogo", response_model=ApiResponse[Catalogo])
def catalogo():
    return ApiResponse.ok(data=service.obtener_catalogo())
