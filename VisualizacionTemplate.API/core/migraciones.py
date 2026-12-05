from pathlib import Path

from alembic import command
from alembic.config import Config

ARCHIVO_CONFIGURACION = Path(__file__).resolve().parents[1] / "alembic.ini"


def migrar() -> None:
    command.upgrade(Config(str(ARCHIVO_CONFIGURACION)), "head")
