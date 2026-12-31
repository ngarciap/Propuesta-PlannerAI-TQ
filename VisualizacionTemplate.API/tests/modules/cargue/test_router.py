import io

import pandas as pd
import pytest

from auth import roles
from auth.jwt_bearer import get_current_user
from core.config import settings
from main import app
from modules.cargue import service
from modules.configuracion.dependencias import sesion

RUTA = "/api/Cargue"
CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


@pytest.fixture
def admin_sin_base(cliente_admin):
    app.dependency_overrides[sesion] = lambda: None
    return cliente_admin


def en_csv(df: pd.DataFrame) -> bytes:
    return df.to_csv(index=False).encode()


def en_xlsx(df: pd.DataFrame) -> bytes:
    salida = io.BytesIO()
    df.to_excel(salida, index=False)
    return salida.getvalue()


def subir(cliente, contenido: bytes, nombre="base.csv"):
    return cliente.post(RUTA, files={"archivo": (nombre, contenido)})


def test_solo_el_administrador_carga_datos(cliente):
    assert subir(cliente, b"a\n1\n").status_code == 403


def test_sin_base_configurada_responde_503(cliente_admin):
    assert subir(cliente_admin, b"a\n1\n").status_code == 503


@pytest.mark.parametrize("nombre,contenido,mensaje", [
    ("base.txt", b"x", "Formato no soportado"), ("base.xlsx", b"no es un libro", "No se pudo leer el archivo"),
])
def test_un_archivo_que_no_se_puede_leer_responde_400(admin_sin_base, nombre, contenido, mensaje):
    respuesta = subir(admin_sin_base, contenido, nombre)

    assert respuesta.status_code == 400 and mensaje in respuesta.json()["message"]


def test_un_archivo_por_encima_del_tope_se_rechaza(admin_sin_base, monkeypatch):
    monkeypatch.setattr(settings, "BE_MAX_ARCHIVO_MB", 1)

    assert subir(admin_sin_base, b"a\n" + b"1\n" * (600 * 1024)).status_code == 413


def test_las_cargas_seguidas_desde_la_misma_ip_se_limitan(admin_sin_base):
    respuestas = [subir(admin_sin_base, b"x", "base.txt").status_code for _ in range(25)]

    assert (respuestas[0], respuestas[-1]) == (400, 429)


def test_un_archivo_invalido_responde_422_con_los_motivos(admin_sin_base, datos_plan):
    respuesta = subir(admin_sin_base, en_csv(datos_plan.assign(periodo="enero")))

    assert respuesta.status_code == 422 and "AAAA-MM" in respuesta.json()["message"]


@pytest.mark.integracion
class TestContraSqlServer:
    @pytest.fixture(autouse=True)
    def preparar(self, cliente_bd, sesion_bd):
        app.dependency_overrides[get_current_user] = lambda: {"username": "ana", "roles": [roles.ADMINISTRADOR, roles.PLANNER]}
        self.cliente, self.db = cliente_bd, sesion_bd

    def evacuacion_de_marca_a(self) -> list[float]:
        bloque = self.cliente.post("/api/Planeacion/calcular", json={"contexto": CONTEXTO, "operaciones": []}).json()["data"]
        return next(f["valores"][:12] for f in bloque["filas"] if f["clave"] == "marca|Marca A|evacuacion")

    @pytest.mark.parametrize("nombre,escribir", [("base.csv", en_csv), ("BASE.XLSX", en_xlsx)])
    def test_lo_cargado_es_lo_que_usa_la_planeacion(self, datos_plan, nombre, escribir):
        service.cargar(self.db, datos_plan, "PRUEBA")
        antes = self.evacuacion_de_marca_a()

        respuesta = subir(self.cliente, escribir(datos_plan.assign(evacuacion_fcst=datos_plan["evacuacion_fcst"] * 2)), nombre)

        assert respuesta.status_code == 200
        resumen = respuesta.json()["data"]
        assert (resumen["combinaciones_nuevas"], resumen["combinaciones_retiradas"], resumen["marcas_sin_mercado"]) == ([], [], 0)
        assert self.evacuacion_de_marca_a() == pytest.approx([2 * v for v in antes])

    def test_un_archivo_rechazado_conserva_los_datos_anteriores(self, datos_plan):
        service.cargar(self.db, datos_plan, "PRUEBA")
        antes = self.evacuacion_de_marca_a()

        assert subir(self.cliente, en_csv(pd.concat([datos_plan, datos_plan.iloc[:1]]))).status_code == 422
        assert self.evacuacion_de_marca_a() == antes
