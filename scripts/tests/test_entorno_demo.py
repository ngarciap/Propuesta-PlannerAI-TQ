import json

import pandas as pd
import pytest

import datos_demo
import entorno_demo
from entorno_demo import main, nombre_base


def test_la_base_de_pruebas_nunca_es_la_configurada():
    assert nombre_base("PyG_DESA") == "PyG_DESA_pruebas"
    assert nombre_base("PyG_DESA_pruebas") == "PyG_DESA_pruebas"


def test_sin_base_configurada_explica_que_falta():
    with pytest.raises(SystemExit, match="BE_DB_NAME"):
        nombre_base("")


def test_sin_carpeta_de_trabajo_ni_base_pide_una(capsys):
    with pytest.raises(SystemExit):
        main([])


def test_la_aplicacion_corre_sobre_la_base_de_pruebas(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(entorno_demo, "base_de_pruebas", lambda resembrar: nombre_base("PlannerAI"))

    assert main([str(tmp_path)]) == 0

    entorno = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert (entorno["BE_USE_MOCK"], entorno["BE_DB_NAME"]) == ("BACK_DB", "PlannerAI_pruebas")


def test_reiniciar_borra_los_planes_guardados_el_corte_y_los_chats_y_repone_los_datos(monkeypatch):
    ejecutadas, cargados = [], []
    conexion = type("C", (), {"cursor": lambda self: type("K", (), {"execute": lambda _, sql: ejecutadas.append(sql)})()})()
    monkeypatch.setattr(datos_demo, "cargar_en_sql", cargados.append)

    datos_demo.reiniciar(conexion)

    assert ejecutadas == ["DELETE FROM PLANES", "DELETE FROM CORTE_REALES", "DELETE FROM CONVERSACIONES"]
    pd.testing.assert_frame_equal(cargados[0], datos_demo.generar())
