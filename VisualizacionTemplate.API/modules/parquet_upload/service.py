import io
import logging
import os
from typing import Any, Dict, List

import pandas as pd

logger = logging.getLogger(__name__)


class ParquetUploadService:
    @staticmethod
    def guardar_parquet(contenido: bytes, nombre_archivo: str, parquet_dir: str) -> Dict[str, Any]:
        if nombre_archivo.endswith(".csv"):
            df = pd.read_csv(io.BytesIO(contenido))
        else:
            df = pd.read_excel(io.BytesIO(contenido), engine="openpyxl")

        destino_dir = os.path.join(parquet_dir, "data")
        os.makedirs(destino_dir, mode=0o755, exist_ok=True)

        ruta = os.path.join(destino_dir, "base_plana.parquet")
        df.to_parquet(ruta, index=False, engine="pyarrow")

        logger.info("Parquet guardado: %s (%d filas)", ruta, len(df))
        return {"filas": len(df), "columnas": list(df.columns)}

    @staticmethod
    def leer_parquet(parquet_dir: str) -> Dict[str, Any]:
        ruta = os.path.join(parquet_dir, "data", "base_plana.parquet")
        if not os.path.exists(ruta):
            raise FileNotFoundError("Base plana no cargada. Use POST /cargar-base primero.")

        df = pd.read_parquet(ruta, engine="pyarrow")
        # NaN y NaT no son JSON válido.
        filas: List[Dict[str, Any]] = df.where(pd.notna(df), None).to_dict(orient="records")

        return {"filas": filas, "columnas": list(df.columns), "total": len(filas)}
