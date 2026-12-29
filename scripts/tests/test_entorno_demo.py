import json

import pandas as pd
import pytest

import datos_demo
from entorno_demo import main, nombre_base


def test_en_el_mock_deja_el_parquet_en_la_carpeta_de_trabajo_y_no_toca_la_base(tmp_path, capsys):
    assert main([str(tmp_path)]) == 0

    entorno = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert entorno["BE_USE_MOCK"] == "BACK_MOCK"
    pd.testing.assert_frame_equal(pd.read_parquet(tmp_path / "parquet" / "data" / "base_plana.parquet"), datos_demo.generar())
    assert entorno["BE_PARQUET_DIR"] == str((tmp_path / "parquet").resolve())


def test_la_base_de_pruebas_nunca_es_la_configurada():
    assert nombre_base("PyG_DESA") == "PyG_DESA_pruebas"
    assert nombre_base("PyG_DESA_pruebas") == "PyG_DESA_pruebas"


def test_sin_base_configurada_explica_que_falta():
    with pytest.raises(SystemExit, match="BE_DB_NAME"):
        nombre_base("")


def test_sin_carpeta_de_trabajo_ni_base_pide_una(capsys):
    with pytest.raises(SystemExit):
        main([])


@pytest.mark.parametrize("configurada,esperada", [("PlannerAI", "PlannerAI_pruebas"), ("", None)], ids=["con_base", "sin_base"])
def test_en_el_mock_los_procesos_que_escriben_usan_la_base_de_pruebas(tmp_path, capsys, monkeypatch, configurada, esperada):
    import entorno_demo

    monkeypatch.setattr(entorno_demo, "importar_api", lambda: (type("S", (), {"BE_DB_NAME": configurada}), None))
    monkeypatch.setattr(entorno_demo, "base_de_pruebas", lambda: nombre_base(configurada))

    assert main([str(tmp_path)]) == 0

    entorno = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert entorno["BE_USE_MOCK"] == "BACK_MOCK"
    assert entorno.get("BE_DB_NAME") == esperada


def test_reiniciar_borra_los_planes_guardados_el_corte_y_los_chats():
    ejecutadas = []
    conexion = type("C", (), {"cursor": lambda self: type("K", (), {"execute": lambda _, sql: ejecutadas.append(sql)})()})()

    datos_demo.reiniciar(conexion)

    assert ejecutadas == ["DELETE FROM PLANES", "DELETE FROM CORTE_REALES", "DELETE FROM CONVERSACIONES"]
