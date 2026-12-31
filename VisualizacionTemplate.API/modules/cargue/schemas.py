from pydantic import BaseModel, ConfigDict, Field


class ResumenCargue(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    cargue_id: int
    filas_mercado: int
    filas_marca: int
    combinaciones_nuevas: list[tuple[str, str, str]] = Field(description="línea, mercado y marca que no estaban en el cargue anterior")
    combinaciones_retiradas: list[tuple[str, str, str]]
    marcas_sin_mercado: int = Field(description="cifras de marca en un mes sin el tamaño de su mercado")
