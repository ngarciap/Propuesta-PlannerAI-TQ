from contextlib import nullcontext

import pandas as pd
import pytest
from sqlalchemy import delete, text
from sqlalchemy.orm import Session

import main
from modules.cargue import memoria, service
from modules.cargue.models import FactMarca, FactMercado, FechaCargue

pytestmark = pytest.mark.integracion


@pytest.fixture(autouse=True)
def memoria_vacia(monkeypatch):
    monkeypatch.setattr(memoria, "_memoria", None)


@pytest.fixture
def sin_datos(sesion_bd):
    sesion_bd.execute(delete(FactMarca))
    sesion_bd.execute(delete(FactMercado))
    return sesion_bd


def test_lee_una_sola_vez_hasta_que_llega_otro_cargue(sesion_bd, datos_plan):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")
    primera = memoria.datos_vigentes(sesion_bd)
    assert memoria.datos_vigentes(sesion_bd) is primera

    service.cargar(sesion_bd, datos_plan.assign(evacuacion_real=7.0), "PRUEBA")

    assert (memoria.datos_vigentes(sesion_bd)["evacuacion_real"] == 7.0).all()


def test_el_corte_no_altera_los_datos_completos_y_tambien_se_recarga(sesion_bd, datos_plan):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")

    con_corte = memoria.datos_vigentes(sesion_bd, "2026-08")

    assert con_corte.loc[con_corte["mercado_real"].notna(), "periodo"].max() == "2026-08"
    assert memoria.datos_vigentes(sesion_bd, "2026-08") is con_corte
    completa = memoria.datos_vigentes(sesion_bd)
    assert completa.loc[completa["mercado_real"].notna(), "periodo"].max() == "2026-10"

    service.cargar(sesion_bd, datos_plan.assign(evacuacion_fcst=7.0), "PRUEBA")
    assert (memoria.datos_vigentes(sesion_bd, "2026-08")["evacuacion_fcst"] == 7.0).all()


def test_si_llega_un_cargue_durante_la_lectura_se_vuelve_a_leer(sesion_bd, datos_plan, monkeypatch):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")
    lecturas = []

    def leer(db) -> pd.DataFrame:
        lecturas.append(service.leer(db))
        if len(lecturas) == 1:
            service.cargar(db, datos_plan.assign(evacuacion_real=7.0), "PRUEBA")
        return lecturas[-1]

    monkeypatch.setattr(memoria, "leer", leer)

    assert (memoria.datos_vigentes(sesion_bd)["evacuacion_real"] == 7.0).all()
    assert len(lecturas) == 2


def test_sin_datos_la_planeacion_responde_404_con_el_motivo(sin_datos, cliente_bd):
    respuesta = cliente_bd.get("/api/Planeacion/contextos")

    assert respuesta.status_code == 404
    assert respuesta.json()["message"] == "No hay datos de mercados cargados en este ambiente."


def test_la_api_arranca_aunque_no_haya_datos(sin_datos, monkeypatch, caplog):
    monkeypatch.setattr(main, "SessionLocal", lambda: nullcontext(sin_datos))

    main._convertir_guardados()

    assert "No hay datos de mercados" in caplog.text


def test_un_cargue_sin_terminar_no_detiene_las_consultas(sesion_bd, motor_bd):
    sesion_bd.add(FechaCargue(origen="EN CURSO"))
    sesion_bd.flush()

    with Session(motor_bd) as otra:
        otra.execute(text("SET LOCK_TIMEOUT 1000"))
        ultimo = memoria._ultimo_cargue(otra)
        otra.execute(text("SET LOCK_TIMEOUT -1"))

    assert ultimo != memoria._ultimo_cargue(sesion_bd)
