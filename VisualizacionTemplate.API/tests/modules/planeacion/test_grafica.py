import numpy as np
import pandas as pd
import pytest

from core.config import settings
from modules.planeacion import schemas as s
from modules.planeacion import service

PERIODOS = [str(p) for p in pd.period_range("2021-01", "2027-12", freq="M")]
CORTE = PERIODOS.index("2026-10")
COMPETIDORES = {f"Comp {n:02d}": 0.01 * n for n in range(1, 11)}


def _datos() -> pd.DataFrame:
    """Mercado real 1.000 + 10 por mes; Marca A 20 %, Marca B 5,5 % y diez competidores de 1 % a 10 %. Colocación de A = 100 + mes."""
    filas = []
    for t, periodo in enumerate(PERIODOS):
        real, plan = t <= CORTE, periodo >= "2026-01"
        mercado = 1000.0 + 10 * t
        for marca, cuota in {"Marca A": 0.20, "Marca B": 0.055, **COMPETIDORES}.items():
            es_tq = marca.startswith("Marca")
            coloc = (100.0 + t if marca == "Marca A" else 10.0) if es_tq else np.nan
            fila = {
                "periodo": periodo, "pais": "Colombia", "linea": "L1", "mercado": "M1", "marca": marca, "es_tq": es_tq, "tipo_venta": "Comercial",
                "mercado_real": mercado if real else np.nan, "evacuacion_real": mercado * cuota if real else np.nan,
                "colocacion_real": coloc if real else np.nan, "inventario_real": 100.0 if real and es_tq else np.nan,
                "mercado_fcst": np.nan if real else 2000.0, "evacuacion_fcst": np.nan if real else 2000.0 * cuota,
                "colocacion_fcst": np.nan if real else coloc, "epm_colocacion": coloc,
                "mercado_ppto": 3000.0 if plan else np.nan, "evacuacion_ppto": 3000.0 * cuota if plan else np.nan,
            }
            for n in range(1, 5):
                fila[f"mercado_rev{n}"] = 4000.0 + n if plan else np.nan
                fila[f"evacuacion_rev{n}"] = 1000.0 * cuota if plan else np.nan
            filas.append(fila)
    return pd.DataFrame(filas)


@pytest.fixture(scope="module")
def datos():
    return _datos()


def graficar(datos, *operaciones, **cambios) -> s.Grafica:
    planes = [s.PlanDeContexto(contexto=s.Contexto(pais="Colombia", linea="L1", tipo_venta="Comercial", ano=2027), operaciones=list(operaciones))]
    return service.grafica(datos, s.SolicitudSoMovil(**{"pais": "Colombia", "tipo_venta": "Comercial", "escenario": "4TA. REV.", "planes": planes, **cambios}))


def fila(g: s.Grafica, grupo: str, nombre: str | None = None) -> s.FilaGrafica:
    return next(f for f in g.filas if f.grupo == grupo and nombre in (None, f.nombre))


def mes(g: s.Grafica, f: s.FilaGrafica, periodo: str) -> float | None:
    return f.mensual[g.periodos.index(periodo)]


def fijar(variable: str, entidad: str, valor: float) -> s.FijarCeldas:
    return s.FijarCeldas(tipo="fijar_celdas", variable=variable, mercado=None if variable == "mercado" else "M1", entidad=entidad, valores={1: valor})


def test_ca_11_01_ejes_de_siete_anos_y_treinta_meses_hasta_diciembre(datos):
    g = graficar(datos)

    assert g.anos == list(range(2021, 2028))
    assert (g.periodos[0], g.periodos[-1], len(g.periodos)) == ("2025-07", "2027-12", 30)
    assert all(len(f.anual) == 7 and len(f.mensual) == 30 for f in g.filas)


def test_ca_11_02_filas_en_el_orden_de_la_grafica_con_diez_marcas_por_participacion(datos):
    g = graficar(datos)

    assert [f.grupo for f in g.filas] == [
        "real", "ppto", "escenario", "normalizada", "tq", *["competidor"] * 5, "tq", *["competidor"] * 3,
        "resto", "total_tq", "obj_ppto", "obj_escenario",
    ]
    assert mes(g, fila(g, "resto"), "2026-10") == pytest.approx(0.225)
    assert mes(g, fila(g, "total_tq"), "2026-10") == pytest.approx(0.255)


def test_ca_11_03_la_revision_se_dibuja_desde_el_primer_mes_de_su_trimestre(datos):
    g = graficar(datos)
    escenario, real = fila(g, "escenario"), fila(g, "real")

    assert (g.escenario, escenario.nombre) == ("4TA. REV.", "Mcdo IV Rev")
    assert [mes(g, escenario, p) for p in ("2026-09", "2026-10", "2026-12", "2027-01")] == [None, 4004.0, 4004.0, 2000.0]
    assert [mes(g, real, p) for p in ("2026-10", "2026-11")] == [1690.0, None]


def test_el_escenario_ppto_solo_dibuja_el_ano_siguiente(datos):
    escenario = fila(graficar(datos, escenario="PPTO"), "escenario")

    assert escenario.nombre == "Mcdo Ppto 2027"
    assert escenario.mensual[:18] == [None] * 18


def test_los_anos_son_promedios_mensuales_y_el_ano_en_curso_estima_los_meses_abiertos(datos):
    g = graficar(datos)
    real = fila(g, "real")
    reales_2026 = sum(1000.0 + 10 * t for t in range(60, 70))

    assert real.anual[0] == pytest.approx(1055.0)
    assert real.anual[5] == pytest.approx((reales_2026 + 2 * 4004) / 12)
    assert g.total_ano == pytest.approx(reales_2026 + 2 * 4004)
    assert fila(g, "escenario").anual == [None] * 6 + [2000.0]


def test_la_participacion_del_ano_pondera_por_mercado(datos):
    g = graficar(datos)
    reales_2026 = sum(1000.0 + 10 * t for t in range(60, 70))

    assert fila(g, "tq", "Marca A").anual[5] == pytest.approx((reales_2026 * 0.2 + 2 * 200) / (reales_2026 + 2 * 4004), abs=1e-5)
    assert fila(g, "competidor", "Comp 10").anual[4:] == [pytest.approx(0.1), None, None]


def test_cv_18_01_venta_normalizada_promedia_la_colocacion_de_tres_meses(datos):
    g = graficar(datos, mercado="M1", marca="Marca A")

    assert mes(g, fila(g, "normalizada"), "2026-10") == pytest.approx((167 + 168 + 169) / 3 / 1690, abs=1e-6)


def test_cv_19_01_las_tendencias_usan_los_ultimos_13_y_36_reales():
    reales = np.array([500.0] * 30 + [100.0] * 23 + [200.0 + 5 * i for i in range(13)] + [np.nan] * 4)
    corta, larga = service._tendencia(reales, 13), service._tendencia(reales, 36)

    assert np.isnan(corta[:53]).all() and np.isnan(larga[:30]).all()
    assert corta[53:] == pytest.approx([200.0 + 5 * i for i in range(17)])
    assert larga[30:] == pytest.approx(np.polyval(np.polyfit(np.arange(36), reales[30:66], 1), np.arange(40)))


def test_una_tendencia_con_menos_de_dos_reales_queda_vacia():
    assert np.isnan(service._tendencia(np.array([np.nan, 5.0, np.nan]), 13)).all()


def test_las_tendencias_llegan_hasta_diciembre_del_ano_siguiente(datos):
    g = graficar(datos)

    assert g.tendencia_corta[:3] == [None] * 3
    assert g.tendencia_corta[-1] == pytest.approx(1830.0) == g.tendencia_larga[-1]
    assert g.tendencia_anual[-1] is None


def test_ca_11_05_el_plan_digitado_mueve_barra_participacion_y_venta_normalizada(datos):
    antes = graficar(datos, mercado="M1", marca="Marca A")
    g = graficar(datos, fijar("mercado", "M1", 5000.0), fijar("participacion", "Marca A", 0.3), mercado="M1", marca="Marca A")

    assert mes(g, fila(g, "escenario"), "2027-01") == 5000.0
    assert mes(g, fila(g, "obj_escenario"), "2027-01") == pytest.approx(0.3)
    assert mes(g, fila(g, "normalizada"), "2027-01") != mes(antes, fila(antes, "normalizada"), "2027-01")


def test_ca_11_04_solo_se_edita_el_mercado_y_la_marca_filtrados(datos):
    def editables(**filtros):
        return [f.grupo for f in graficar(datos, **filtros).filas if f.editable]

    assert editables() == []
    assert editables(mercado="M1") == ["escenario"]
    assert editables(mercado="M1", marca="Marca A") == ["escenario", "obj_escenario"]


def test_coincide_con_so_movil_en_el_plan(datos):
    filtros = {"pais": "Colombia", "tipo_venta": "Comercial", "mercado": "M1", "marca": "Marca A", "escenario": "4TA. REV."}
    movil = service.so_movil(datos, s.SolicitudSoMovil(**filtros))
    g = service.grafica(datos, s.SolicitudSoMovil(**filtros))

    assert fila(g, "escenario").mensual[-12:] == next(c for c in movil.columnas if c.clave == "nueva_1").valores
    evacuacion = next(c for c in movil.evacuacion if c.clave == "nueva_1").valores
    assert [som * m for som, m in zip(fila(g, "obj_escenario").mensual[-12:], fila(g, "escenario").mensual[-12:])] == pytest.approx(evacuacion)


def test_endpoint_responde_y_rechaza_filtros_invalidos(cliente, monkeypatch, tmp_path):
    destino = tmp_path / "data" / "base_plana.parquet"
    destino.parent.mkdir(parents=True)
    _datos().to_parquet(destino, index=False)
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
    cuerpo = {"pais": "Colombia", "tipo_venta": "Comercial"}

    ok = cliente.post("/api/Planeacion/grafica", json=cuerpo)
    invalido = cliente.post("/api/Planeacion/grafica", json={**cuerpo, "mercado": "M1", "marca": "Comp 01"})

    assert ok.status_code == 200
    assert ok.json()["data"]["escenario"] == "PPTO"
    assert invalido.status_code == 400


def test_ca_11_16_los_estimados_digitados_mueven_el_escenario_y_el_promedio_del_ano_en_curso(datos):
    ctx = s.Contexto(pais="Colombia", linea="L1", tipo_venta="Comercial", ano=2026)
    celdas = {"tipo": "fijar_celdas", "valores": {11: 8000}}
    plan = s.PlanDeContexto(contexto=ctx, operaciones=[
        s.FijarCeldas(**celdas, variable="mercado", entidad="M1"),
        s.FijarCeldas(tipo="fijar_celdas", variable="evacuacion", mercado="M1", entidad="Marca B", valores={11: 4000}),
    ])
    antes, g = graficar(datos), graficar(datos, planes=[plan])
    en_curso = antes.anos.index(2026)

    def cambio(grupo, nombre=None):
        return fila(g, grupo, nombre).anual[en_curso] - fila(antes, grupo, nombre).anual[en_curso]

    assert mes(g, fila(g, "escenario"), "2026-11") == 8000.0
    assert mes(g, fila(g, "obj_escenario"), "2026-11") == pytest.approx((0.2 * 1000 / 4004 * 8000 + 4000) / 8000)
    assert cambio("real") == pytest.approx((8000 - 4004) / 12)
    assert cambio("tq", "Marca B") > 0 > cambio("tq", "Marca A")
    assert [mes(g, fila(g, x), "2026-11") for x in ("ppto", "obj_ppto")] == [mes(antes, fila(antes, x), "2026-11") for x in ("ppto", "obj_ppto")]
    assert mes(g, fila(g, "escenario"), "2026-12") == 4004.0


def test_ca_11_19_el_forecast_va_en_los_meses_abiertos_y_no_cambia_con_lo_digitado(datos):
    g = graficar(datos, fijar("mercado", "M1", 5000.0), fijar("participacion", "Marca A", 0.3), mercado="M1", marca="Marca A")
    mercado, participacion = g.forecast

    assert (mercado.nombre, participacion.nombre) == ("Mcdo Forecast", "Marca A (Forecast)")
    assert mercado.mensual == [None] * 16 + [2000.0] * 14
    assert participacion.mensual == [None] * 16 + [pytest.approx(0.2)] * 14
    assert mercado.anual == [None] * 6 + [2000.0]
    assert participacion.anual == [None] * 6 + [pytest.approx(0.2)]
    assert graficar(datos).forecast[1].nombre == "Total TQ (Forecast)"
