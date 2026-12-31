import pytest
from sqlalchemy import update

from core.database import get_db
from main import app
from modules.cargue.models import DimPais

CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}
OPERACION = {"tipo": "fijar_celdas", "variable": "mercado", "entidad": "Dolor y fiebre", "valores": {"1": 99999.0}}


def plan(version=0, operaciones=(OPERACION,), **contexto):
    return {"contexto": {**CONTEXTO, **contexto}, "operaciones": list(operaciones), "version": version}


def test_sin_base_configurada_guardar_responde_503(cliente):
    respuesta = cliente.put("/api/Planeacion/planes", json={"planes": [plan()]})

    assert respuesta.status_code == 503
    assert "no está disponible" in respuesta.json()["message"]


def test_sin_base_configurada_cargar_responde_503(cliente):
    assert cliente.get("/api/Planeacion/planes").status_code == 503


@pytest.fixture
def con_sesion(cliente):
    app.dependency_overrides[get_db] = object
    return cliente


def test_el_mismo_plan_dos_veces_en_una_solicitud_se_rechaza(con_sesion):
    respuesta = con_sesion.put("/api/Planeacion/planes", json={"planes": [plan(), plan()]})

    assert respuesta.status_code == 400


def test_una_operacion_desconocida_no_se_guarda(con_sesion):
    respuesta = con_sesion.put("/api/Planeacion/planes", json={"planes": [plan(operaciones=[{"tipo": "borrar_todo"}])]})

    assert respuesta.status_code == 400


def test_sin_rol_planner_no_guarda(cliente_admin):
    assert cliente_admin.put("/api/Planeacion/planes", json={"planes": [plan()]}).status_code == 403


@pytest.mark.integracion
class TestContraSqlServer:
    @pytest.fixture(autouse=True)
    def preparar(self, cliente_bd):
        self.cliente = cliente_bd

    def guardar(self, *planes):
        return self.cliente.put("/api/Planeacion/planes", json={"planes": list(planes)})

    def test_ca_09_12_lo_guardado_se_carga_al_volver(self):
        guardado = self.guardar(plan())

        assert guardado.status_code == 200
        assert guardado.json()["data"][0]["version"] == 1
        cargados = {(p["contexto"]["linea"], p["contexto"]["ano"]): p for p in self.cliente.get("/api/Planeacion/planes").json()["data"]}
        assert cargados[("Analgésicos", 2027)]["operaciones"][0]["valores"] == {"1": 99999.0}

    def test_guardar_de_nuevo_reemplaza_las_operaciones_y_sube_la_version(self):
        self.guardar(plan())

        respuesta = self.guardar(plan(version=1, operaciones=[]))

        assert respuesta.json()["data"][0] == plan(version=2, operaciones=[])

    def test_ca_09_14_guardar_sobre_una_version_anterior_responde_409_y_no_cambia_nada(self):
        self.guardar(plan())
        self.guardar(plan(version=1, operaciones=[]))

        respuesta = self.guardar(plan(version=1), plan(linea="Antigripales"))

        assert respuesta.status_code == 409
        assert "recargue" in respuesta.json()["message"]
        cargados = self.cliente.get("/api/Planeacion/planes").json()["data"]
        assert [p for p in cargados if p["contexto"]["linea"] == "Antigripales"] == []

    def test_un_plan_que_ya_existe_no_se_guarda_como_nuevo(self):
        self.guardar(plan())

        assert self.guardar(plan(version=0)).status_code == 409

    def test_rn_172_un_plan_con_un_nombre_que_no_esta_en_los_datos_no_se_guarda(self):
        validos = [plan(ano=2098), plan(ano=2099)]
        antes = self.cliente.get("/api/Planeacion/planes").json()["data"]
        for malo in ({"pais": "Narnia"}, {"linea": "No existe"}, {"tipo_venta": "No existe"}):
            respuesta = self.guardar(validos[0], plan(**malo), validos[1])

            assert respuesta.status_code == 400
            assert "no está en los datos de mercados" in respuesta.json()["message"]
        assert self.cliente.get("/api/Planeacion/planes").json()["data"] == antes

    def test_rn_172_si_un_cargue_corrige_el_nombre_el_plan_lo_sigue(self, sesion_bd):
        self.guardar(plan(ano=2098))

        sesion_bd.execute(update(DimPais).where(DimPais.nombre == "Colombia").values(nombre="COLOMBIA"))
        sesion_bd.expire_all()

        planes = self.cliente.get("/api/Planeacion/planes").json()["data"]
        assert [p["contexto"]["pais"] for p in planes if p["contexto"]["ano"] == 2098] == ["COLOMBIA"]
