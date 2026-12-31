from dataclasses import dataclass, field
from threading import Lock

import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.cargue.models import FactMarca, FechaCargue
from modules.cargue.service import leer
from modules.planeacion.service import aplicar_corte


class SinDatos(LookupError):
    pass


@dataclass
class _Memoria:
    cargue_id: int
    completa: pd.DataFrame
    por_corte: dict[str, pd.DataFrame] = field(default_factory=dict)


_memoria: _Memoria | None = None
_candado = Lock()


def _ultimo_cargue(db: Session) -> int | None:
    # Sin READPAST la consulta espera a que termine el cargue en curso; en Azure SQL (RCSI) READPAST exige READCOMMITTEDLOCK.
    return db.scalar(select(func.max(FechaCargue.id)).with_hint(FechaCargue, "WITH (READPAST, READCOMMITTEDLOCK)", "mssql"))


def _cargar_en_memoria(db: Session) -> _Memoria:
    # `leer` hace varias consultas: si un cargue termina entre ellas, mezclaría cifras de los dos.
    while True:
        cargue_id = _ultimo_cargue(db)
        if cargue_id is None or db.scalar(select(FactMarca.periodo).limit(1)) is None:
            raise SinDatos("No hay datos de mercados cargados en este ambiente.")
        completa = leer(db)
        if _ultimo_cargue(db) == cargue_id:
            return _Memoria(cargue_id, completa)


def datos_vigentes(db: Session, corte: str | None = None) -> pd.DataFrame:
    """Las cifras del último cargue. Se comparten entre solicitudes: quien las reciba no debe modificarlas."""
    global _memoria
    ultimo = _ultimo_cargue(db)
    with _candado:
        if _memoria is None or _memoria.cargue_id != ultimo:
            _memoria = _cargar_en_memoria(db)
        memoria = _memoria
        if corte is None:
            return memoria.completa
        if corte not in memoria.por_corte:
            memoria.por_corte[corte] = aplicar_corte(memoria.completa, corte)
        return memoria.por_corte[corte]
