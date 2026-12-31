import numpy as np
import pandas as pd
import pytest

from core.config import settings
from modules.planeacion import schemas as s
from modules.planeacion import service

ULTIMO_REAL = "2026-10"
MERCADOS = {"M1": ("L1", "Marca A", 100.0), "M2": ("L2", "Marca B", 50.0)}


def _datos() -> pd.DataFrame:
    """Cada mercado con un valor fijo por serie: real = base, forecast = 2 × base, PPTO = 3 × base, revisión n = 4 × base + n."""
    filas = []
    for periodo in (str(p) for p in pd.period_range("2021-01", "2028-12", freq="M")):
        real, ano = periodo <= ULTIMO_REAL, int(periodo[:4])
        for mercado, (linea, marca, base) in MERCADOS.items():
            fila = {
                "periodo": periodo, "pais": "Colombia", "linea": linea, "mercado": mercado, "marca": marca,
                "es_tq": True, "tipo_venta": "Comercial",
                "mercado_real": base if real else np.nan, "evacuacion_real": base / 10 if real else np.nan,
                "colocacion_real": base / 10 if real else np.nan, "inventario_real": base if real else np.nan,
                "mercado_fcst": np.nan if real else 2 * base, "evacuacion_fcst": np.nan if real else base / 5,
                "colocacion_fcst": np.nan if real else base / 5, "epm_colocacion": base / 10,
                "mercado_ppto": 3 * base if ano >= 2026 else np.nan, "evacuacion_ppto": base / 2 if ano >= 2026 else np.nan,
            }
            for n in range(1, 5):
                fila[f"mercado_rev{n}"] = 4 * base + n if 2026 <= ano <= 2027 else np.nan
                fila[f"evacuacion_rev{n}"] = base + n if 2026 <= ano <= 2027 else np.nan
            filas.append(fila)
    return pd.DataFrame(filas)


@pytest.fixture(scope="module")
def datos():
    return _datos()


def solicitud(**cambios) -> s.SolicitudSoMovil:
    return s.SolicitudSoMovil(**{"pais": "Colombia", "tipo_venta": "Comercial", **cambios})


def columna(resultado: s.SoMovil, clave: str) -> s.ColumnaSoMovil:
    return next(c for c in resultado.columnas if c.clave == clave)


def plan_m1(ano=2027, pais="Colombia", valores=None) -> s.PlanDeContexto:
    return s.PlanDeContexto(
        contexto=s.Contexto(pais=pais, linea="L1", tipo_venta="Comercial", ano=ano),
        operaciones=[s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores=valores or {1: 999})],
    )


def test_informe_tiene_las_columnas_del_libro_en_orden(datos):
    r = service.so_movil(datos, solicitud())

    assert (r.ano, r.mes_corte) == (2026, 10)
    assert [c.clave for c in r.columnas] == [
        "real_5", "real_4", "real_3", "real_2", "real_1", "ppto",
        "rev1", "cump_rev1", "aprox1", "rev2", "cump_rev2", "aprox2",
        "rev3", "cump_rev3", "aprox3", "rev4", "cump_rev4", "aprox4",
        "real", "cump_real", "var_real", "cump_real_rev",
        "ppto_1", "nueva_0", "nueva_1", "pron_0", "pron_1",
    ]
    assert [columna(r, f"real_{k}").subtitulo for k in range(5, 0, -1)] == ["2021", "2022", "2023", "2024", "2025"]


def test_ca_09_07_todas_las_lineas_suman_todos_los_mercados(datos):
    r = service.so_movil(datos, solicitud())

    assert columna(r, "real_1").valores == [150.0] * 12
    assert r.mercados == ["M1", "M2"]


def test_el_real_del_ano_en_curso_llega_hasta_el_corte(datos):
    valores = columna(service.so_movil(datos, solicitud(linea="L1")), "real").valores

    assert valores == [100.0] * 10 + [None, None]


def test_ca_09_04_el_escenario_llena_los_meses_abiertos_de_la_nueva_proyeccion(datos):
    ppto = columna(service.so_movil(datos, solicitud(mercado="M1")), "nueva_0").valores
    rev2 = columna(service.so_movil(datos, solicitud(mercado="M1", escenario="2DA. REV.")), "nueva_0").valores

    assert ppto == [100.0] * 10 + [300.0, 300.0]
    assert rev2 == [100.0] * 10 + [402.0, 402.0]


def test_ca_09_02_la_nueva_proyeccion_del_ano_siguiente_arranca_en_el_forecast(datos):
    assert columna(service.so_movil(datos, solicitud(mercado="M1")), "nueva_1").valores == [200.0] * 12


def test_ca_09_03_lo_digitado_en_el_motor_de_pan_01_llega_al_informe(datos):
    r = service.so_movil(datos, solicitud(planes=[plan_m1()]))

    assert columna(r, "nueva_1").valores[:2] == [999.0 + 100.0, 300.0]


def test_un_plan_de_otro_ano_o_pais_no_cambia_el_informe(datos):
    r = service.so_movil(datos, solicitud(mercado="M1", planes=[plan_m1(ano=2026, valores={11: 5}), plan_m1(pais="Ecuador")]))

    assert columna(r, "nueva_1").valores == [200.0] * 12


def test_ca_09_01_solo_se_edita_con_un_mercado(datos):
    agregado = service.so_movil(datos, solicitud(linea="L1"))
    mercado = service.so_movil(datos, solicitud(mercado="M1"))

    assert not agregado.editable and not any(c.editable for c in agregado.columnas)
    assert mercado.editable and columna(mercado, "nueva_1").editable and mercado.linea_del_mercado == "L1"
    assert [c.clave for c in mercado.columnas if c.editable] == ["nueva_0", "nueva_1"]


def test_ca_09_08_la_revision_vigente_sale_del_mes_de_corte(datos):
    c = columna(service.so_movil(datos, solicitud()), "cump_real_rev")

    assert (c.base, c.referencia, c.subtitulo) == ("real", "rev4", "(Rev.4)")


def test_un_mercado_de_otra_linea_es_contexto_invalido(datos):
    with pytest.raises(service.ContextoInvalido):
        service.so_movil(datos, solicitud(linea="L1", mercado="M2"))


def test_el_endpoint_responde_el_informe(cliente, monkeypatch, tmp_path):
    destino = tmp_path / "data" / "base_plana.parquet"
    destino.parent.mkdir(parents=True)
    _datos().to_parquet(destino, index=False)
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")

    ok = cliente.post("/api/Planeacion/so-movil", json={"pais": "Colombia", "tipo_venta": "Comercial", "mercado": "M1"})
    invalido = cliente.post("/api/Planeacion/so-movil", json={"pais": "Colombia", "tipo_venta": "Comercial", "mercado": "M9"})
    escenario = cliente.post("/api/Planeacion/so-movil", json={"pais": "Colombia", "tipo_venta": "Comercial", "escenario": "5TA"})

    assert ok.status_code == 200 and ok.json()["data"]["editable"] is True
    assert invalido.status_code == 400
    assert escenario.status_code == 400 and "escenario" in str(escenario.json())


def test_ca_09_09_cada_revision_tiene_cifras_desde_su_trimestre_y_se_ve_la_del_corte(datos):
    r = service.so_movil(datos, solicitud(linea="L1"))

    assert columna(r, "rev1").valores == [401.0] * 12
    assert columna(r, "rev2").valores == [None] * 3 + [402.0] * 9
    assert columna(r, "rev4").valores == [None] * 9 + [404.0] * 3
    assert r.revision_visible == 4


def test_ca_09_10_los_titulos_de_la_nueva_proyeccion_siguen_el_escenario(datos):
    ppto = service.so_movil(datos, solicitud())
    rev2 = service.so_movil(datos, solicitud(escenario="2DA. REV."))

    assert [(columna(ppto, k).titulo, columna(ppto, k).subtitulo) for k in ("nueva_0", "nueva_1", "pron_1")] == [
        ("REAL", "2026"), ("PPTO", "2027"), ("PPTO", "2027")]
    assert [(columna(rev2, k).titulo, columna(rev2, k).subtitulo) for k in ("nueva_0", "nueva_1")] == [
        ("2DA. REV.", "PTE. AÑO"), ("2DA. APROX.", "PROX. AÑO")]


def test_rn_96_el_informe_no_muestra_el_ano_2028(datos):
    for escenario in ("PPTO", "2DA. REV."):
        r = service.so_movil(datos, solicitud(escenario=escenario))

        assert all("2028" not in f"{c.titulo} {c.subtitulo}" for c in r.columnas)


def evacuacion(resultado: s.SoMovil, clave: str) -> list:
    return next(c for c in resultado.evacuacion if c.clave == clave).valores


def fijar_marca(variable: str, valores: dict, otra_op=(), ano=2027) -> s.PlanDeContexto:
    return s.PlanDeContexto(
        contexto=s.Contexto(pais="Colombia", linea="L1", tipo_venta="Comercial", ano=ano),
        operaciones=[*otra_op, s.FijarCeldas(tipo="fijar_celdas", variable=variable, mercado="M1", entidad="Marca A", valores=valores)],
    )


@pytest.fixture(scope="module")
def con_dos_marcas(datos):
    a = datos[datos["marca"] == "Marca A"]
    series = [c for c in datos.columns if c.startswith("evacuacion_")]
    c = a.assign(marca="Marca C", **{x: a[x] / 2 for x in series})
    return pd.concat([datos, c, a.assign(marca="Competidor 1", es_tq=False)], ignore_index=True)


def test_la_evacuacion_tiene_las_mismas_columnas_que_el_mercado(datos):
    r = service.so_movil(datos, solicitud(mercado="M1", escenario="2DA. REV."))

    assert [(c.clave, c.titulo, c.subtitulo) for c in r.evacuacion] == [(c.clave, c.titulo, c.subtitulo) for c in r.columnas]
    assert evacuacion(r, "real_1") == [10.0] * 12
    assert evacuacion(r, "nueva_0") == [10.0] * 10 + [102.0] * 2
    assert evacuacion(r, "nueva_1") == [20.0] * 12


def test_ca_09_17_sin_marca_la_evacuacion_es_el_total_tq_y_no_se_edita(con_dos_marcas):
    r = service.so_movil(con_dos_marcas, solicitud(mercado="M1"))

    assert r.marcas == ["Marca A", "Marca C"]
    assert evacuacion(r, "real_1") == [15.0] * 12
    assert evacuacion(r, "nueva_1") == [30.0] * 12
    assert not any(c.editable for c in r.evacuacion)


def test_la_marca_filtra_la_evacuacion_y_no_el_mercado(con_dos_marcas):
    r = service.so_movil(con_dos_marcas, solicitud(mercado="M1", marca="Marca C"))

    assert evacuacion(r, "real_1") == [5.0] * 12
    assert columna(r, "real_1").valores == [100.0] * 12
    assert [c.clave for c in r.evacuacion if c.editable] == ["nueva_0", "nueva_1"]


def test_ca_09_18_la_participacion_digitada_cambia_la_evacuacion_del_mes(datos):
    r = service.so_movil(datos, solicitud(mercado="M1", marca="Marca A", planes=[fijar_marca("participacion", {1: 0.25})]))

    assert evacuacion(r, "nueva_1") == [50.0] + [20.0] * 11
    assert columna(r, "nueva_1").valores == [200.0] * 12


def test_ca_09_19_la_evacuacion_digitada_se_mantiene_si_cambia_el_mercado(datos):
    mercado = s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={1: 400, 2: 400})
    r = service.so_movil(datos, solicitud(mercado="M1", marca="Marca A", planes=[fijar_marca("evacuacion", {1: 70}, [mercado])]))

    assert columna(r, "nueva_1").valores[:3] == [400.0, 400.0, 200.0]
    assert evacuacion(r, "nueva_1")[:3] == [70.0, 40.0, 20.0]


@pytest.mark.parametrize("filtros", [{"mercado": "M1", "marca": "Marca B"}, {"marca": "Marca A"}])
def test_una_marca_fuera_del_mercado_o_sin_mercado_es_contexto_invalido(datos, filtros):
    with pytest.raises(service.ContextoInvalido):
        service.so_movil(datos, solicitud(**filtros))


@pytest.mark.parametrize("escenario", ["PPTO", "4TA. REV."])
def test_ca_09_24_el_estimado_digitado_reemplaza_al_escenario_y_el_otro_mes_lo_conserva(datos, escenario):
    antes = service.so_movil(datos, solicitud(mercado="M1", escenario=escenario))
    r = service.so_movil(datos, solicitud(mercado="M1", escenario=escenario, planes=[plan_m1(ano=2026, valores={11: 555})]))

    assert columna(r, "nueva_0").valores == [100.0] * 10 + [555.0, columna(antes, "nueva_0").valores[11]]
    assert columna(r, "ppto").valores == columna(antes, "ppto").valores
    assert columna(r, "nueva_1").valores == columna(antes, "nueva_1").valores


def test_ca_09_25_la_participacion_del_estimado_calcula_su_evacuacion(datos):
    mercado = s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={11: 400})
    r = service.so_movil(datos, solicitud(mercado="M1", marca="Marca A", planes=[fijar_marca("participacion", {11: 0.25}, [mercado], 2026)]))

    assert evacuacion(r, "nueva_0") == [10.0] * 10 + [100.0, 50.0]


def test_ca_09_26_borrar_el_estimado_vuelve_al_escenario(datos):
    plan = plan_m1(ano=2026, valores={11: 555})
    plan.operaciones.append(s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={11: None}))

    assert columna(service.so_movil(datos, solicitud(mercado="M1", planes=[plan])), "nueva_0").valores == [100.0] * 10 + [300.0] * 2


def test_ca_09_27_el_real_que_llega_reemplaza_el_estimado_digitado(datos):
    plan = plan_m1(ano=2026, valores={9: 555, 11: 555})
    abierto = service.so_movil(service.aplicar_corte(datos, "2026-08"), solicitud(mercado="M1", planes=[plan]))
    cerrado = service.so_movil(datos, solicitud(mercado="M1", planes=[plan]))

    assert columna(abierto, "nueva_0").valores[8] == 555.0
    assert columna(cerrado, "nueva_0").valores == [100.0] * 10 + [555.0, 300.0]


def test_en_un_nivel_agregado_el_estimado_digitado_suma_con_los_demas_mercados(datos):
    r = service.so_movil(datos, solicitud(planes=[plan_m1(ano=2026, valores={11: 555})]))

    assert columna(r, "nueva_0").valores == [150.0] * 10 + [555.0 + 150.0, 450.0]
