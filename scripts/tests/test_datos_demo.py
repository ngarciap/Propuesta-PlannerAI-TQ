import pandas as pd

from datos_demo import CANALES, LINEAS, generar, main


def test_la_misma_semilla_da_los_mismos_datos():
    pd.testing.assert_frame_equal(generar(7), generar(7))
    assert not generar(7).equals(generar(8))


def test_cubre_cada_mes_marca_y_canal_sin_vacios():
    datos = generar(meses=3)
    marcas = sum(len(m) for m in LINEAS.values())

    assert len(datos) == 3 * marcas * len(CANALES)
    assert list(datos["periodo"].unique()) == ["2026-08", "2026-09", "2026-10"]
    assert not datos.isna().any().any()


def test_la_venta_neta_es_positiva_y_menor_que_la_bruta():
    datos = generar()
    neta = datos["venta_bruta"] - datos["devoluciones"] - datos["notas_credito"]

    assert (neta > 0).all()
    assert (neta <= datos["venta_bruta"]).all()


def test_escribe_el_parquet_que_lee_el_api(tmp_path):
    destino = tmp_path / "data" / "base_plana.parquet"

    assert main(["--destino", str(destino)]) == 0

    pd.testing.assert_frame_equal(pd.read_parquet(destino), generar())
