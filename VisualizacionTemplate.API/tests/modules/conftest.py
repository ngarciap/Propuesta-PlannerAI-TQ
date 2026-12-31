import numpy as np
import pandas as pd
import pytest

from main import app
from modules.configuracion.dependencias import datos_de_planeacion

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
    escenarios = {f"{v}_{x}": np.nan for v in ("mercado", "evacuacion") for x in ("ppto", "rev1", "rev2", "rev3", "rev4")}
    return pd.DataFrame(filas).assign(**escenarios)


@pytest.fixture
def datos_plan() -> pd.DataFrame:
    return generar_datos()


def generar_historia(crecimiento_forecast: float = 0.05) -> pd.DataFrame:
    """M1 parejo todos los meses: 1.000 en 2021 y crece 2 %, 3 %, 5 %, 4 % y 4 %. Marca A tiene siempre 10 % y Comp X 30 %.
    Para 2027 el PPTO crece 10 %, las revisiones 3 % y el forecast lo que se pida."""
    niveles = dict(zip(range(2021, 2027), np.cumprod([1000, 1.02, 1.03, 1.05, 1.04, 1.04])))
    en_2027 = {"fcst": 1 + crecimiento_forecast, "ppto": 1.10, **{f"rev{n}": 1.03 for n in range(1, 5)}}
    filas = []
    for periodo in (str(p) for p in pd.period_range("2021-01", "2027-12", freq="M")):
        real, ano = periodo <= ULTIMO_REAL, int(periodo[:4])
        series = {x: niveles[2026] * (factor if ano == 2027 else 1) if ano >= 2026 else np.nan for x, factor in en_2027.items()}
        for marca, cuota in (("Marca A", 0.10), ("Comp X", 0.30)):
            es_tq = marca == "Marca A"
            actual = niveles[ano] if real else np.nan
            filas.append({
                "periodo": periodo, "pais": "Colombia", "linea": "Analgésicos", "mercado": "M1", "marca": marca, "es_tq": es_tq, "tipo_venta": "Comercial",
                "mercado_real": actual, "evacuacion_real": actual * cuota, "colocacion_real": actual * cuota if es_tq else np.nan,
                "inventario_real": 200.0 if real and es_tq else np.nan, "colocacion_fcst": series["fcst"] * cuota if es_tq else np.nan, "epm_colocacion": np.nan,
                **{f"mercado_{x}": v for x, v in series.items()}, **{f"evacuacion_{x}": v * cuota for x, v in series.items()},
            })
    return pd.DataFrame(filas)


@pytest.fixture
def datos_historia() -> pd.DataFrame:
    return generar_historia()


@pytest.fixture
def con_datos():
    """Los endpoints de planeación calculan con estos datos, sin SQL Server. Al llamarla se cambian por otros."""
    def usar(df: pd.DataFrame) -> None:
        app.dependency_overrides[datos_de_planeacion] = lambda: df

    usar(generar_datos())
    yield usar
    app.dependency_overrides.pop(datos_de_planeacion, None)
