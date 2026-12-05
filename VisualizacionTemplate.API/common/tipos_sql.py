"""En SQL Server el `DateTime` genérico es DATETIME; las migraciones crean DATETIME2 y `alembic check` reportaría la diferencia."""
from sqlalchemy import DateTime
from sqlalchemy.dialects.mssql import DATETIME2

FechaHora = DateTime().with_variant(DATETIME2(), "mssql")
