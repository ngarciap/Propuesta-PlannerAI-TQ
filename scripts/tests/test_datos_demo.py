import pandas as pd
import pytest

from datos_demo import COMPETIDORES_POR_MERCADO, LINEAS, PAISES, TIPOS_VENTA, ULTIMO_MES, generar, main


def test_la_misma_semilla_da_los_mismos_datos():
    pd.testing.assert_frame_equal(generar(7), generar(7))
    assert not generar(7).equals(generar(8))


def test_cubre_cada_mes_marca_pais_y_tipo_venta():
    datos = generar(meses_historia=3)
    marcas = sum(len(m) + COMPETIDORES_POR_MERCADO for mercados in LINEAS.values() for m in mercados.values())

    assert datos["periodo"].iloc[0] == "2026-08"
    assert datos["periodo"].max() == "2027-12"
    assert len(datos) == datos["periodo"].nunique() * marcas * len(PAISES) * len(TIPOS_VENTA)


def test_los_meses_reales_traen_real_y_los_del_ano_en_curso_y_futuros_forecast():
    datos = generar()
    reales, futuros = datos[datos["periodo"] <= ULTIMO_MES], datos[datos["periodo"] > ULTIMO_MES]

    assert reales[["mercado_real", "evacuacion_real"]].notna().all().all()
    en_curso = reales["periodo"].str[:4] == ULTIMO_MES[:4]
    assert reales.loc[~en_curso, ["mercado_fcst", "evacuacion_fcst"]].isna().all().all()
    assert reales.loc[en_curso, ["mercado_fcst", "evacuacion_fcst"]].notna().all().all()
    assert futuros[["mercado_fcst", "evacuacion_fcst"]].notna().all().all()
    assert futuros[["mercado_real", "evacuacion_real"]].isna().all().all()


def test_solo_las_marcas_tq_tienen_colocacion_inventario_y_epm():
    datos = generar()
    tq, competencia = datos[datos["es_tq"]], datos[~datos["es_tq"]]

    assert tq["epm_colocacion"].notna().all()
    assert competencia[["colocacion_real", "inventario_real", "epm_colocacion"]].isna().all().all()


def test_el_mercado_es_el_mismo_para_todas_las_marcas_del_mercado():
    datos = generar()
    distintos = datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])["mercado_real"].nunique(dropna=False)

    assert (distintos == 1).all()


def test_la_evacuacion_no_supera_el_mercado():
    datos = generar().dropna(subset=["mercado_real"])
    total = datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])["evacuacion_real"].sum()
    mercado = datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])["mercado_real"].first()

    assert (total <= mercado).all()


def test_escribe_el_parquet_que_lee_el_api(tmp_path):
    destino = tmp_path / "data" / "base_plana.parquet"

    assert main(["--destino", str(destino)]) == 0

    pd.testing.assert_frame_equal(pd.read_parquet(destino), generar())


def test_ppto_y_revisiones_solo_en_sus_anos():
    datos = generar()
    ano = int(ULTIMO_MES[:4])
    anos = datos["periodo"].str[:4].astype(int)
    revisiones = ["mercado_rev1", "mercado_rev2", "mercado_rev3", "mercado_rev4"]

    assert datos.loc[anos >= ano, "mercado_ppto"].notna().all()
    assert datos.loc[anos < ano, "mercado_ppto"].isna().all()
    assert datos.loc[anos.between(ano, ano + 1), revisiones].notna().all().all()
    assert datos.loc[(anos < ano) | (anos > ano + 1), revisiones].isna().all().all()
    assert (datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])["mercado_ppto"].nunique(dropna=False) == 1).all()


def test_la_evacuacion_trae_ppto_y_revisiones_en_los_mismos_meses_que_el_mercado():
    datos = generar()

    for serie in ("ppto", "rev1", "rev2", "rev3", "rev4"):
        assert (datos[f"evacuacion_{serie}"].notna() == datos[f"mercado_{serie}"].notna()).all()
        total = datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])[f"evacuacion_{serie}"].sum()
        mercado = datos.groupby(["periodo", "pais", "mercado", "tipo_venta"])[f"mercado_{serie}"].first()
        assert (total <= mercado.fillna(0)).all()


@pytest.mark.parametrize("servidor,base", [("servidor.database.windows.net", "PlannerAI"), ("localhost", "")], ids=["remoto", "sin_base"])
def test_los_datos_sinteticos_no_se_cargan_fuera_del_sql_server_local(monkeypatch, servidor, base):
    import entorno_demo

    monkeypatch.setattr(entorno_demo, "importar_api", lambda: (type("S", (), {"BE_DB_HOST": servidor, "BE_DB_NAME": base}), None))

    with pytest.raises(SystemExit, match="SQL Server local"):
        main(["--sql"])
