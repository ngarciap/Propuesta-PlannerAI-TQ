import argparse
import sys
from pathlib import Path

import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parents[1]
API = next((p for p in sorted(RAIZ.glob("*.API")) if p.is_dir()), RAIZ / "API")
DESTINO = API / "data" / "parquet" / "data" / "base_plana.parquet"
MODELO = "parquet"
SEMILLA = 2026
ULTIMO_MES = "2026-10"

LINEAS = {"Analgésicos": ["Marca A", "Marca B"], "Vitaminas": ["Marca C", "Marca D"]}
CANALES = ["Comercial", "Institucional"]


def generar(semilla: int = SEMILLA, meses: int = 24) -> pd.DataFrame:
    azar = np.random.default_rng(semilla)
    filas = []
    for periodo in pd.period_range(end=ULTIMO_MES, periods=meses, freq="M"):
        for linea, marcas in LINEAS.items():
            for marca in marcas:
                for canal in CANALES:
                    presupuesto = round(float(azar.uniform(500, 1500)), 2)
                    venta_bruta = round(presupuesto * float(azar.uniform(0.8, 1.2)), 2)
                    filas.append({
                        "periodo": str(periodo),
                        "linea": linea,
                        "marca": marca,
                        "canal": canal,
                        "venta_bruta": venta_bruta,
                        "devoluciones": round(venta_bruta * float(azar.uniform(0, 0.05)), 2),
                        "notas_credito": round(venta_bruta * float(azar.uniform(0, 0.03)), 2),
                        "presupuesto": presupuesto,
                    })
    return pd.DataFrame(filas)


def main(argumentos: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description="Deja los datos sintéticos de demostración donde los lee el API en BACK_MOCK")
    parser.add_argument("--destino", type=Path, default=DESTINO, help="Archivo Parquet de salida")
    parser.add_argument("--semilla", type=int, default=SEMILLA)
    opciones = parser.parse_args(argumentos)

    datos = generar(opciones.semilla)
    opciones.destino.parent.mkdir(parents=True, exist_ok=True)
    datos.to_parquet(opciones.destino, index=False, engine="pyarrow")
    print(f"{len(datos)} filas sintéticas en {opciones.destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
