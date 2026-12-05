import numpy as np
import pandas as pd
import pytest

from core.config import settings

ULTIMO_REAL = "2026-10"
PERIODOS = [str(p) for p in pd.period_range("2025-01", "2027-12", freq="M")]
ULTIMOS_12 = PERIODOS[PERIODOS.index(ULTIMO_REAL) - 11: PERIODOS.index(ULTIMO_REAL) + 1]
ULTIMOS_6 = ULTIMOS_12[-6:]


def _mercado_m2(periodo: str) -> float:
    if periodo not in ULTIMOS_12:
        return 100.0
    return {"01": 120.0, "12": 240.0}.get(periodo[-2:], 84.0)


def _cuota_competidor(periodo: str) -> float:
    if periodo not in ULTIMOS_12:
        return 0.10
    return 0.10 + 0.02 * ULTIMOS_12.index(periodo) / 11


def generar_datos() -> pd.DataFrame:
    """M1 = 1.000 cada mes con Marca A (10 %, un mes en 18 %), Marca B (20 %) y Comp X (de 10 % a 12 % en el último año);
    M2 con Marca C y la estacionalidad de CV-10-01. Forecast: igual al último real; inventario de Marca A = 200."""
    filas = []
    for periodo in PERIODOS:
        real = periodo <= ULTIMO_REAL
        for mercado, marca, es_tq in [("M1", "Marca A", True), ("M1", "Marca B", True), ("M1", "Comp X", False), ("M2", "Marca C", True)]:
            merc = 1000.0 if mercado == "M1" else _mercado_m2(periodo)
            cuota = {"Marca A": 0.18 if periodo == "2025-06" else 0.10, "Marca B": 0.20,
                     "Comp X": _cuota_competidor(periodo), "Marca C": 0.10}[marca]
            evac = merc * cuota
            coloc = evac
            if marca == "Marca A" and periodo in ULTIMOS_6:
                coloc = [110.0, 90.0, 100.0][ULTIMOS_6.index(periodo) % 3]
            inv = {"Marca A": 200.0, "Marca B": 400.0, "Marca C": 50.0}.get(marca, np.nan)
            merc_fcst = 1000.0 if mercado == "M1" else 100.0
            evac_fcst = merc_fcst * (0.10 if marca == "Marca A" else cuota)
            filas.append({
                "periodo": periodo, "pais": "Colombia", "linea": "Analgésicos", "mercado": mercado, "marca": marca,
                "es_tq": es_tq, "tipo_venta": "Comercial",
                "mercado_real": merc if real else np.nan,
                "evacuacion_real": evac if real else np.nan,
                "colocacion_real": coloc if real and es_tq else np.nan,
                "inventario_real": inv if real and es_tq else np.nan,
                "mercado_fcst": np.nan if real else merc_fcst,
                "evacuacion_fcst": np.nan if real else evac_fcst,
                "colocacion_fcst": np.nan if real or not es_tq else evac_fcst,
                "epm_colocacion": evac if es_tq else np.nan,
            })
    return pd.DataFrame(filas)


@pytest.fixture
def datos_plan() -> pd.DataFrame:
    return generar_datos()


@pytest.fixture
def parquet_plan(monkeypatch, tmp_path):
    destino = tmp_path / "data" / "base_plana.parquet"
    destino.parent.mkdir(parents=True)
    generar_datos().to_parquet(destino, index=False)
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
    return tmp_path
