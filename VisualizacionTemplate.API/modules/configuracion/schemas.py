from datetime import datetime

from pydantic import BaseModel, Field


class Corte(BaseModel):
    periodo: str | None = Field(description="Mes fijado como último real; vacío si el corte es automático")
    vigente: str
    ultimo_real: str
    disponibles: list[str]
    version: int
    se_puede_guardar: bool
    actualizado_por: str | None = None
    actualizado_en: datetime | None = None


class SolicitudCorte(BaseModel):
    periodo: str | None = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")
    version: int = Field(ge=0)
