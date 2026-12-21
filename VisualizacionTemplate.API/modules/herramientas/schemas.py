from typing import Literal

from pydantic import BaseModel

Estado = Literal["disponible", "planeada"]


class Herramienta(BaseModel):
    nombre: str
    familia: str
    descripcion: str
    estado: Estado


class Catalogo(BaseModel):
    total: int
    disponibles: int
    planeadas: int
    herramientas: list[Herramienta]
