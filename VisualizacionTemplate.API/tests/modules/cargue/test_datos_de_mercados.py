import numpy as np
import pandas as pd
import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from modules.cargue import service
from modules.cargue.models import DimMarca, FactMarca, FactMercado, FechaCargue

INTEGRACION = pytest.mark.integracion


def ordenar(df):
    return df[service.COLUMNAS].sort_values(service.LLAVE_MARCA, ignore_index=True)


def en_otro(df, columna, valor, marca="Marca A"):
    extra = df[df["marca"] == marca].assign(**{columna: valor})
    if columna == "mercado":
        tamanos = df[df["mercado"] == valor].drop_duplicates(service.LLAVE_MERCADO)[[*service.LLAVE_MERCADO, *service.MERCADO.values()]]
        extra = extra.drop(columns=list(service.MERCADO.values())).merge(tamanos, on=service.LLAVE_MERCADO)
    return pd.concat([df, extra], ignore_index=True)


def cambiar(df, columna, valor):
    df[columna] = df[columna].astype(object if isinstance(valor, str) else df[columna].dtype)
    df.loc[0, columna] = valor
    return df


@pytest.mark.parametrize("dano,mensaje", [
    (lambda d: d.drop(columns="mercado_rev4"), "Faltan columnas: mercado_rev4"),
    (lambda d: d.iloc[:0], "No hay filas"),
    (lambda d: cambiar(d, "marca", "marca a"), "mayúsculas distintas"),
    (lambda d: cambiar(d, "linea", "Analgésicos "), "espacios sobrantes"),
    (lambda d: cambiar(d, "periodo", "2026-13"), "AAAA-MM"),
    (lambda d: cambiar(d, "mercado_real", "mil"), "no es numérica"),
    (lambda d: cambiar(d, "evacuacion_real", -1.0), "negativas"),
    (lambda d: cambiar(d, "evacuacion_real", np.inf), "fuera de rango"),
    (lambda d: cambiar(d, "mercado_real", 5.0), "cifras distintas entre sus marcas"),
    (lambda d: cambiar(d, "es_tq", False), "como TQ y como competencia"),
    (lambda d: pd.concat([d, d.iloc[:1]]), "filas repetidas"),
])
def test_un_archivo_con_errores_se_rechaza_y_dice_por_que(datos_plan, dano, mensaje):
    with pytest.raises(service.CargueInvalido, match=mensaje):
        service.validar(dano(datos_plan))


def test_una_marca_en_dos_mercados_y_un_mercado_en_dos_lineas_son_validos(datos_plan):
    service.validar(en_otro(datos_plan, "mercado", "M2"))
    service.validar(en_otro(datos_plan, "linea", "Vitaminas"))


@INTEGRACION
def test_lo_leido_es_igual_a_lo_cargado(sesion_bd, datos_historia):
    resumen = service.cargar(sesion_bd, datos_historia, "PRUEBA")

    pd.testing.assert_frame_equal(service.leer(sesion_bd), ordenar(datos_historia), check_dtype=False)
    assert sesion_bd.get(FechaCargue, resumen.cargue_id).origen == "PRUEBA"
    assert set(sesion_bd.scalars(select(FactMercado.cargue_id).distinct())) == {resumen.cargue_id}


@INTEGRACION
@pytest.mark.parametrize("columna,valor", [("mercado", "M2"), ("linea", "Vitaminas")])
def test_sin_jerarquia_ninguna_cifra_se_pierde(sesion_bd, datos_plan, columna, valor):
    datos = en_otro(datos_plan, columna, valor)

    service.cargar(sesion_bd, datos, "PRUEBA")

    pd.testing.assert_frame_equal(service.leer(sesion_bd), ordenar(datos), check_dtype=False)


@INTEGRACION
def test_un_cargue_nuevo_reemplaza_y_reporta_las_combinaciones_que_cambian(sesion_bd, datos_plan):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")
    ids = dict(sesion_bd.execute(select(DimMarca.nombre, DimMarca.id)).all())
    movida = datos_plan[datos_plan["marca"] != "Marca C"]
    movida = movida.assign(linea=movida["linea"].where(movida["marca"] != "Marca B", "Vitaminas"))

    resumen = service.cargar(sesion_bd, movida, "PRUEBA")

    assert resumen.combinaciones_nuevas == [("Vitaminas", "M1", "Marca B")]
    assert resumen.combinaciones_retiradas == [("Analgésicos", "M1", "Marca B"), ("Analgésicos", "M2", "Marca C")]
    assert "Marca C" not in set(service.leer(sesion_bd)["marca"])
    assert dict(sesion_bd.execute(select(DimMarca.nombre, DimMarca.id)).all()) == ids


@INTEGRACION
def test_reporta_las_marcas_sin_mercado(sesion_bd, datos_plan):
    datos_plan.loc[(datos_plan["mercado"] == "M2") & (datos_plan["periodo"] == "2026-01"), "mercado_real"] = np.nan

    assert service.cargar(sesion_bd, datos_plan, "PRUEBA").marcas_sin_mercado == 1


@INTEGRACION
def test_si_el_cargue_falla_a_la_mitad_quedan_los_datos_anteriores(sesion_bd, datos_plan, monkeypatch):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")
    insertar = service._insertar

    def falla_en_marcas(db, modelo, *resto):
        if modelo is FactMarca:
            raise RuntimeError("se cortó la conexión")
        insertar(db, modelo, *resto)

    monkeypatch.setattr(service, "_insertar", falla_en_marcas)
    with pytest.raises(RuntimeError):
        service.cargar(sesion_bd, datos_plan.assign(evacuacion_real=1.0), "PRUEBA")

    pd.testing.assert_frame_equal(service.leer(sesion_bd), ordenar(datos_plan), check_dtype=False)


@INTEGRACION
@pytest.mark.parametrize("cambio", [{"escenario": "OTRO"}, {"periodo": "2026-13"}, {"evacuacion": -1}, {"marca_id": 0}])
def test_la_base_rechaza_lo_que_no_cumple_las_restricciones(sesion_bd, datos_plan, cambio):
    service.cargar(sesion_bd, datos_plan, "PRUEBA")
    fila = sesion_bd.scalars(select(FactMarca).where(FactMarca.escenario == "REAL")).first()
    valores = {c.key: getattr(fila, c.key) for c in FactMarca.__mapper__.column_attrs} | {"periodo": "2030-01"} | cambio

    sesion_bd.add(FactMarca(**valores))
    with pytest.raises(IntegrityError):
        sesion_bd.flush()
    sesion_bd.rollback()
    assert sesion_bd.scalar(select(func.count()).select_from(FactMarca)) > 0
