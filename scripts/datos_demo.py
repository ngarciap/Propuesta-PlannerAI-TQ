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
ULTIMO_PLAN = "2027-12"

PAISES = {"Colombia": 1.0, "Ecuador": 0.35}
TIPOS_VENTA = {"Comercial": 1.0, "Institucional": 0.3}
LINEAS = {
    "Analgésicos": {"Dolor y fiebre": ["Marca A", "Marca B"], "Antigripales": ["Marca C"]},
    "Vitaminas": {"Multivitamínicos": ["Marca D", "Marca E"]},
    "Cuidado personal": {"Protección solar": ["Marca F"]},
}
COMPETIDORES_POR_MERCADO = 2
COLUMNAS = [
    "periodo", "pais", "linea", "mercado", "marca", "es_tq", "tipo_venta",
    "mercado_real", "evacuacion_real", "colocacion_real", "inventario_real",
    "mercado_fcst", "evacuacion_fcst", "colocacion_fcst", "epm_colocacion",
    "mercado_ppto", "mercado_rev1", "mercado_rev2", "mercado_rev3", "mercado_rev4",
    "evacuacion_ppto", "evacuacion_rev1", "evacuacion_rev2", "evacuacion_rev3", "evacuacion_rev4",
]


def _marcas_del_mercado(mercados: dict, mercado: str, numero_competidor: int) -> list[tuple[str, bool]]:
    competidores = [(f"Competidor {numero_competidor + i}", False) for i in range(COMPETIDORES_POR_MERCADO)]
    return [(m, True) for m in mercados[mercado]] + competidores


def generar(semilla: int = SEMILLA, meses_historia: int = 70) -> pd.DataFrame:
    azar = np.random.default_rng(semilla)
    # Generador aparte: así estas series no cambian las cifras de las demás columnas.
    azar_evacuacion = np.random.default_rng([semilla, 1])
    reales = pd.period_range(end=ULTIMO_MES, periods=meses_historia, freq="M")
    futuros = pd.period_range(start=reales[-1] + 1, end=ULTIMO_PLAN, freq="M")
    periodos = reales.append(futuros)
    n_real, n_total = len(reales), len(periodos)
    t = np.arange(n_total)
    ventana = slice(max(0, n_real - 6), n_real)
    ano_real = reales[-1].year
    anos = periodos.year.to_numpy()
    con_ppto, con_rev = anos >= ano_real, (anos >= ano_real) & (anos <= ano_real + 1)
    filas = []
    numero_competidor = 1
    for linea, mercados in LINEAS.items():
        for mercado in mercados:
            marcas = _marcas_del_mercado(mercados, mercado, numero_competidor)
            numero_competidor += COMPETIDORES_POR_MERCADO
            fase = azar.uniform(0, 12)
            tamano = azar.uniform(20_000, 60_000)
            crecimiento = azar.uniform(0.02, 0.09) / 12
            estacional = 1 + 0.15 * np.sin(2 * np.pi * (periodos.month.to_numpy() + fase) / 12)
            tendencia = tamano * (1 + crecimiento) ** t * estacional
            cuotas_base = {m: azar.uniform(0.08, 0.22) for m, _ in marcas}
            deriva = {m: azar.uniform(-0.0015, 0.002) for m, _ in marcas}
            for pais, factor_pais in PAISES.items():
                for tipo_venta, factor_tv in TIPOS_VENTA.items():
                    ruido = azar.normal(1, 0.03, n_total)
                    mercado_serie = np.round(tendencia * factor_pais * factor_tv * ruido)
                    mercado_fcst = np.round(tendencia * factor_pais * factor_tv)
                    ppto = np.where(con_ppto, np.round(mercado_fcst * azar.normal(1.03, 0.03, n_total)), np.nan)
                    revisiones = [np.where(con_rev, np.round(mercado_fcst * azar.normal(1, 0.03, n_total)), np.nan) for _ in range(4)]
                    for marca, es_tq in marcas:
                        cuota = np.clip(cuotas_base[marca] + deriva[marca] * t + azar.normal(0, 0.004, n_total), 0.01, 0.4)
                        evac = np.round(mercado_serie * cuota)
                        cuota_reciente = evac[ventana].sum() / mercado_serie[ventana].sum()
                        evac_fcst = np.round(mercado_fcst * cuota_reciente)
                        evac_escenarios = [np.round(m * cuota_reciente * azar_evacuacion.normal(1, 0.02, n_total)) for m in (ppto, *revisiones)]
                        coloc = inv = coloc_fcst = epm = np.full(n_total, np.nan)
                        if es_tq:
                            cobertura = azar.uniform(0.95, 1.12, n_total)
                            coloc = np.round(evac * cobertura)
                            inicial = evac[0] * 1.5
                            inv = np.round(inicial + np.cumsum(coloc - evac))
                            cobertura_hist = coloc[ventana].sum() / evac[ventana].sum()
                            coloc_fcst = np.round(evac_fcst * cobertura_hist)
                            epm = np.round(np.where(t < n_real, coloc, coloc_fcst) * azar.uniform(0.98, 1.05))
                        for i, periodo in enumerate(periodos):
                            es_real = i < n_real
                            filas.append((
                                str(periodo), pais, linea, mercado, marca, es_tq, tipo_venta,
                                mercado_serie[i] if es_real else np.nan,
                                evac[i] if es_real else np.nan,
                                coloc[i] if es_real else np.nan,
                                inv[i] if es_real else np.nan,
                                np.nan if es_real else mercado_fcst[i],
                                np.nan if es_real else evac_fcst[i],
                                np.nan if es_real else coloc_fcst[i],
                                epm[i],
                                ppto[i], *(r[i] for r in revisiones), *(e[i] for e in evac_escenarios),
                            ))
    return pd.DataFrame(filas, columns=COLUMNAS)


def reiniciar(conexion) -> None:
    conexion.cursor().execute("DELETE FROM PLANES")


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
