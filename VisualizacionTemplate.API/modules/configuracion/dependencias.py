import pandas as pd
from fastapi import Depends, HTTPException
from sqlalchemy.orm import Session

from core.database import get_db
from modules.cargue.memoria import SinDatos
from modules.configuracion.service import leer_base


def sesion(db: Session | None = Depends(get_db)) -> Session:
    if db is None:
        raise HTTPException(status_code=503, detail="No hay una base de datos configurada en este ambiente.")
    return db


def datos_de_planeacion(db: Session = Depends(sesion)) -> pd.DataFrame:
    try:
        return leer_base(db)
    except SinDatos as e:
        raise HTTPException(status_code=404, detail=str(e))
