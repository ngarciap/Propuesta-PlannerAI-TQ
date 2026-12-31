import pytest
from sqlalchemy import create_engine, inspect, text

from auth import roles
from auth.jwt_bearer import get_current_user
from core.config import settings
from main import app
from modules.mer.service import leer_tabla, obtener_esquema

RUTA = "/api/Mer/esquema"


def test_ca_13_02_sin_sql_server_entrega_la_base_plana(cliente_admin, parquet_plan):
    datos = cliente_admin.get(RUTA).json()["data"]

    assert datos["tablas"] is None
    assert datos["base_plana"]["nombre"] == "base_plana.parquet"
    assert datos["base_plana"]["filas"] == 36 * 4
    columnas = {c["nombre"]: c["tipo"] for c in datos["base_plana"]["columnas"]}
    assert columnas["mercado_real"] == "double"
    assert columnas["es_tq"] == "bool"


def test_sin_archivo_no_hay_base_plana(cliente_admin, monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))

    assert cliente_admin.get(RUTA).json()["data"] == {"tablas": None, "base_plana": None}


def test_fuera_del_mock_no_se_publica_la_base_plana(cliente_admin, parquet_plan, monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_DB")

    assert cliente_admin.get(RUTA).json()["data"]["base_plana"] is None


def test_ca_13_03_el_planner_recibe_403(cliente):
    assert cliente.get(RUTA).status_code == 403


def test_rn_163_la_llave_foranea_dice_a_que_columna_apunta():
    with create_engine("sqlite://").connect() as conexion:
        conexion.execute(text("CREATE TABLE PADRE (A INTEGER NOT NULL, B INTEGER NOT NULL, PRIMARY KEY (A, B))"))
        conexion.execute(text(
            "CREATE TABLE HIJA (ID INTEGER NOT NULL PRIMARY KEY, PADRE_A INTEGER NOT NULL, PADRE_B INTEGER, "
            "FOREIGN KEY (PADRE_A, PADRE_B) REFERENCES PADRE (A, B))"))
        tabla = leer_tabla(inspect(conexion), "HIJA", 5)

    assert [(c.nombre, c.es_pk, c.obligatoria, c.referencia) for c in tabla.columnas] == [
        ("ID", True, True, None), ("PADRE_A", False, True, "PADRE.A"), ("PADRE_B", False, False, "PADRE.B"),
    ]
    assert tabla.filas == 5


@pytest.mark.integracion
def test_ca_13_01_lee_las_tablas_reales_de_sql_server(cliente_bd):
    app.dependency_overrides[get_current_user] = lambda: {"sub": "1", "username": "admin", "roles": [roles.ADMINISTRADOR]}

    tablas = {t["nombre"]: t for t in cliente_bd.get(RUTA).json()["data"]["tablas"]}

    assert {"PLANES", "CORTE_REALES", "CONVERSACIONES", "FECHA_CARGUE"} <= set(tablas)
    planes = {c["nombre"]: c for c in tablas["PLANES"]["columnas"]}
    assert planes["ID"] == {"nombre": "ID", "tipo": "bigint", "obligatoria": True, "es_pk": True, "referencia": None}
    assert planes["PAIS"]["tipo"] == "nvarchar(80)"
    assert planes["OPERACIONES"]["tipo"] == "nvarchar(max)"
    assert planes["creadoEn"]["obligatoria"] is False
    assert isinstance(tablas["PLANES"]["filas"], int)
    marca = {c["nombre"]: c["referencia"] for c in tablas["FACT_MARCA"]["columnas"]}
    assert (marca["LINEA_ID"], marca["MERCADO_ID"], marca["MARCA_ID"]) == ("DIM_LINEA.ID", "DIM_MERCADO.ID", "DIM_MARCA.ID")


@pytest.mark.integracion
def test_las_filas_salen_del_catalogo(sesion_bd):
    esperadas = sesion_bd.scalar(text("SELECT COUNT(*) FROM alembic_version"))

    tabla = next(t for t in obtener_esquema(sesion_bd, None).tablas if t.nombre == "alembic_version")

    assert tabla.filas == esperadas
