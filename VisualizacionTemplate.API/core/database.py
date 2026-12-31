from typing import Optional

import pyodbc
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from core.config import settings

engine = None
SessionLocal = None


def _valor_odbc(valor: str) -> str:
    """Valor de una cadena ODBC entre llaves: un `;` o una llave dentro de la contraseña no rompen la cadena."""
    return "{" + valor.replace("}", "}}") + "}"


def cadena_conexion(base: Optional[str] = None) -> str:
    credenciales = (
        f"UID={_valor_odbc(settings.BE_DB_USER)};PWD={_valor_odbc(settings.BE_DB_PASS)}"
        if settings.BE_DB_USER or settings.BE_DB_PASS
        else "Trusted_Connection=yes"
    )
    return (
        "DRIVER={ODBC Driver 18 for SQL Server};"
        f"SERVER={settings.BE_DB_HOST},{settings.BE_DB_PORT};"
        f"DATABASE={_valor_odbc(base or settings.BE_DB_NAME)};"
        f"{credenciales};"
        f"Encrypt={'yes' if settings.BE_DB_ENCRYPT else 'no'};"
        f"TrustServerCertificate={'yes' if settings.BE_DB_TRUST_CERT else 'no'}"
    )


def hay_base() -> bool:
    """En FASE MOCK los cálculos leen el Parquet, pero los planes guardados viven en SQL Server si hay una base configurada."""
    return settings.BE_USE_MOCK != "BACK_MOCK" or bool(settings.BE_DB_NAME)


if hay_base():
    # La cadena no pasa por la URL: SQLAlchemy 2.0 y 2.1 decodifican odbc_connect distinto y rompen las contraseñas con «+».
    engine = create_engine(
        "mssql+pyodbc://",
        creator=lambda: pyodbc.connect(cadena_conexion()),
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
        fast_executemany=True,
    )
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    if SessionLocal is None:
        yield None
        return

    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
