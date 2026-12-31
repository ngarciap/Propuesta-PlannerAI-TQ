from pydantic import BaseModel


class Columna(BaseModel):
    nombre: str
    tipo: str
    obligatoria: bool = False
    es_pk: bool = False
    referencia: str | None = None


class Tabla(BaseModel):
    nombre: str
    filas: int | None
    columnas: list[Columna]


class Esquema(BaseModel):
    tablas: list[Tabla] | None
    base_plana: Tabla | None
