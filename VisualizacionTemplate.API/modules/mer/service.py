import os

import pyarrow.parquet as pq
from sqlalchemy import inspect, text
from sqlalchemy.engine import Dialect, Inspector
from sqlalchemy.orm import Session
from sqlalchemy.types import TypeEngine

from modules.mer.schemas import Columna, Esquema, Tabla

# Los índices 0 (heap) y 1 (clustered) tienen todas las filas; sumar los demás las duplicaría.
SQL_FILAS = text(
    "SELECT t.name, SUM(p.rows) FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1) "
    "WHERE t.schema_id = SCHEMA_ID() GROUP BY t.name"
)


def _tipo(tipo: TypeEngine, dialecto: Dialect) -> str:
    if getattr(tipo, "collation", None):
        tipo.collation = None
    return tipo.compile(dialect=dialecto).lower()


def leer_tabla(inspector: Inspector, nombre: str, filas: int | None) -> Tabla:
    pk = inspector.get_pk_constraint(nombre)["constrained_columns"]
    referencias = {
        columna: f"{fk['referred_table']}.{referida}"
        for fk in inspector.get_foreign_keys(nombre)
        for columna, referida in zip(fk["constrained_columns"], fk["referred_columns"])
    }
    return Tabla(nombre=nombre, filas=filas, columnas=[
        Columna(nombre=c["name"], tipo=_tipo(c["type"], inspector.dialect), obligatoria=not c["nullable"],
                es_pk=c["name"] in pk, referencia=referencias.get(c["name"]))
        for c in inspector.get_columns(nombre)
    ])


def _tablas_sql(db: Session) -> list[Tabla]:
    inspector = inspect(db.connection())
    filas = {nombre: total for nombre, total in db.execute(SQL_FILAS)}
    return [leer_tabla(inspector, nombre, filas.get(nombre)) for nombre in sorted(inspector.get_table_names())]


def _base_plana(ruta: str) -> Tabla | None:
    if not os.path.exists(ruta):
        return None
    metadatos = pq.read_metadata(ruta)
    return Tabla(nombre=os.path.basename(ruta), filas=metadatos.num_rows,
                 columnas=[Columna(nombre=c.name, tipo=str(c.type)) for c in metadatos.schema.to_arrow_schema()])


def obtener_esquema(db: Session | None, ruta_base_plana: str | None) -> Esquema:
    return Esquema(
        tablas=_tablas_sql(db) if db is not None else None,
        base_plana=_base_plana(ruta_base_plana) if ruta_base_plana else None,
    )
