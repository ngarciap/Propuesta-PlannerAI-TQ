from typing import List
from pydantic import BaseModel, Field


class UploadResponse(BaseModel):
    filas: int = Field(..., description="Número de filas cargadas del archivo")
    columnas: List[str] = Field(..., description="Nombres de columnas detectadas")
