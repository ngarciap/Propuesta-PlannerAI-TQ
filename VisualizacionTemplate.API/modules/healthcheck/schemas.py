from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field

class HealthCheckResponse(BaseModel):
    timestamp: datetime = Field(..., description="Fecha y hora del ping")
    mode: Optional[str] = Field(None, description="Modo activo: BACK_MOCK o BACK_DB (solo en el ping autenticado)")
    authDisabled: Optional[bool] = Field(None, description="True si la autenticación JWT está desactivada (solo en el ping autenticado)")
    dbConnected: bool = Field(..., description="True si la conexión a SQL Server responde")
    dbError: Optional[str] = Field(None, description="SQLSTATE y causa típica si la conexión falla, sin el texto del error (solo en el ping autenticado)")
    message: str = Field(..., description="Mensaje descriptivo del estado")

    model_config = {
        "from_attributes": True,
        "json_schema_extra": {
            "example": {
                "timestamp": "2026-06-04T10:00:00",
                "mode": "BACK_MOCK",
                "authDisabled": True,
                "dbConnected": False,
                "message": "API operativa"
            }
        }
    }
