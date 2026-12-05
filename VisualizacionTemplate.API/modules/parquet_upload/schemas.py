from typing import Any, Dict, List
from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    filas: int = Field(..., description="Número de filas cargadas del archivo")
    columnas: List[str] = Field(..., description="Nombres de columnas detectadas")


class RawDataResponse(BaseModel):
    filas: List[Dict[str, Any]] = Field(..., description="Registros crudos del Parquet")
    columnas: List[str] = Field(..., description="Nombres de columnas")
    total: int = Field(..., description="Total de filas")
