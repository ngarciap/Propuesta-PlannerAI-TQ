import pytest

from core.config import settings
from core.database import get_db
from main import app

CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}
OPERACION = {"tipo": "fijar_celdas", "variable": "mercado", "entidad": "Dolor y fiebre", "valores": {"1": 99999.0}}


def plan(version=0, operaciones=(OPERACION,), **contexto):
    return {"contexto": {**CONTEXTO, **contexto}, "operaciones": list(operaciones), "version": version}


@pytest.fixture
def en_mock(monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")


def test_sin_base_configurada_guardar_responde_503(cliente, en_mock):
    respuesta = cliente.put("/api/Planeacion/planes", json={"planes": [plan()]})

    assert respuesta.status_code == 503
    assert "no está disponible" in respuesta.json()["message"]


def test_sin_base_configurada_cargar_responde_503(cliente, en_mock):
    assert cliente.get("/api/Planeacion/planes").status_code == 503


@pytest.fixture
def con_sesion(cliente):
    app.dependency_overrides[get_db] = object
    return cliente


def test_el_mismo_plan_dos_veces_en_una_solicitud_se_rechaza(con_sesion, en_mock):
    respuesta = con_sesion.put("/api/Planeacion/planes", json={"planes": [plan(), plan()]})

    assert respuesta.status_code == 400


def test_una_operacion_desconocida_no_se_guarda(con_sesion, en_mock):
    respuesta = con_sesion.put("/api/Planeacion/planes", json={"planes": [plan(operaciones=[{"tipo": "borrar_todo"}])]})

    assert respuesta.status_code == 400


def test_sin_rol_planner_no_guarda(cliente_admin, en_mock):
    assert cliente_admin.put("/api/Planeacion/planes", json={"planes": [plan()]}).status_code == 403


@pytest.mark.integracion
class TestContraSqlServer:
    @pytest.fixture(autouse=True)
    def preparar(self, cliente_bd, monkeypatch):
        monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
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
