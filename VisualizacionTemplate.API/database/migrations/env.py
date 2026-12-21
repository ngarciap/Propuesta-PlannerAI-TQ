"""Entorno de Alembic. Varios procesos pueden arrancar a la vez (workers, instancias, slots): un bloqueo de aplicación de SQL Server los serializa,
y quien lo obtiene después de que otro migró encuentra la base al día. La espera no tiene límite propio: el tope es el límite de arranque del
contenedor, y si quien migra muere, SQL Server libera el bloqueo con su sesión.
"""
import importlib
import logging
from pathlib import Path

from alembic import context

from common.base_model import Base
from core.database import engine

RECURSO_BLOQUEO = "alembic-upgrade"
RAIZ_API = Path(__file__).resolve().parents[2]
ARCHIVOS_MODELOS = ("models.py",)

if not logging.getLogger().handlers:
    logging.basicConfig(level=logging.INFO, format="%(message)s")


def _cargar_modelos() -> None:
    rutas = {ruta for archivo in ARCHIVOS_MODELOS for ruta in (RAIZ_API / "modules").rglob(archivo)}
    for ruta in sorted(rutas):
        importlib.import_module(".".join(ruta.relative_to(RAIZ_API).with_suffix("").parts))


def _tomar_bloqueo(conexion) -> None:
    resultado = conexion.exec_driver_sql(
        "SET NOCOUNT ON; DECLARE @resultado INT; "
        "EXEC @resultado = sp_getapplock @Resource = ?, @LockMode = 'Exclusive', @LockOwner = 'Session', @LockTimeout = -1; "
        "SELECT @resultado;",
        (RECURSO_BLOQUEO,),
    ).scalar()
    conexion.commit()
    if resultado is None or resultado < 0:
        raise RuntimeError(f"No se obtuvo el bloqueo de migración (código {resultado}).")


def _soltar_bloqueo(conexion) -> None:
    conexion.exec_driver_sql("EXEC sp_releaseapplock @Resource = ?, @LockOwner = 'Session';", (RECURSO_BLOQUEO,))
    conexion.commit()


def migrar() -> None:
    if engine is None:
        raise RuntimeError("Las migraciones requieren una base de datos (BE_DB_NAME o BE_USE_MOCK distinto de BACK_MOCK).")
    _cargar_modelos()
    with engine.connect() as conexion:
        _tomar_bloqueo(conexion)
        try:
            context.configure(connection=conexion, target_metadata=Base.metadata, compare_type=True)
            with context.begin_transaction():
                context.run_migrations()
        finally:
            _soltar_bloqueo(conexion)


if context.is_offline_mode():
    raise RuntimeError("Las migraciones se aplican en línea, al arrancar la aplicación.")
migrar()
