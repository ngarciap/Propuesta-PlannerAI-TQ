import pytest
from sqlalchemy import delete

from auth import roles
from auth.jwt_bearer import get_current_user
from core.config import settings
from main import app
from modules.configuracion.models import CorteReales
from modules.configuracion.service import planes_que_dejarian_de_calcularse
from modules.planeacion import schemas as p
from modules.planeacion import service as plan
from modules.planeacion.models import Plan

RUTA = "/api/Configuracion/corte"
CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2026}


def fijar(valores):
    return p.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores=valores)


def total(periodo, valor):
    return p.FijarRestriccion(tipo="fijar_restriccion", variable="mercado", entidad="M1", periodo=periodo, valor=valor)


def guardado(*operaciones):
    return p.PlanGuardado(contexto=p.Contexto(**CONTEXTO), operaciones=list(operaciones), version=1)


@pytest.fixture
def datos(datos_plan):
    """La base de `conftest` no trae forecast en los meses cerrados; para devolver el corte hace falta."""
    en_curso = datos_plan["periodo"].str[:4] == "2026"
    datos_plan.loc[en_curso, "mercado_fcst"] = datos_plan.loc[en_curso, "mercado"].map({"M1": 1500.0, "M2": 100.0})
    datos_plan.loc[en_curso, "evacuacion_fcst"] = datos_plan.loc[en_curso, "mercado_fcst"] * 0.1
    datos_plan.loc[en_curso & datos_plan["es_tq"], "colocacion_fcst"] = datos_plan.loc[en_curso, "evacuacion_fcst"]
    return datos_plan


def test_ca_07_02_los_meses_posteriores_al_corte_pasan_a_estimado(datos):
    base, _ = plan.calcular(plan.aplicar_corte(datos, "2026-08"), p.Contexto(**CONTEXTO), [])

    assert base.ultimo_real == "2026-08"
    assert base.cerrado.tolist() == [True] * 8 + [False] * 4
    assert base.merc[0].tolist() == [1000.0] * 8 + [1500.0] * 4


def test_aplicar_el_corte_no_borra_el_real_de_la_base(datos):
    plan.aplicar_corte(datos, "2026-08")

    assert plan.ultimo_periodo_real(datos) == "2026-10"


def test_ca_07_03_en_automatico_el_real_que_llega_reemplaza_su_estimado(parquet_plan, datos):
    ruta = plan.ruta_base(str(parquet_plan))
    noviembre = datos["periodo"] == "2026-11"
    datos.loc[noviembre, ["mercado_real", "evacuacion_real"]] = [1234.0, 100.0]
    datos.to_parquet(ruta, index=False)

    base, _ = plan.calcular(plan.leer_base(str(parquet_plan)), p.Contexto(**CONTEXTO), [])

    assert base.ultimo_real == "2026-11"
    assert base.merc[0][10] == 1234.0


def test_ca_07_04_cerrar_un_mes_que_vuelve_imposible_un_total_se_detecta(datos):
    abierta = plan.aplicar_corte(datos, "2026-08")

    fallas = planes_que_dejarian_de_calcularse(abierta, datos, [guardado(total("T3", 2500))])

    assert len(fallas) == 1
    assert "Colombia · Analgésicos · Comercial · 2026" in fallas[0] and "menor que lo ya fijado o cerrado" in fallas[0]


def test_ca_07_04_una_cifra_digitada_no_impide_cerrar_su_mes(datos):
    abierta = plan.aplicar_corte(datos, "2026-08")
    planes = [guardado(fijar({9: 5000.0})), guardado(fijar({11: 5000.0})), guardado(total("T3", 3000))]

    assert planes_que_dejarian_de_calcularse(abierta, datos, planes) == []


def test_un_plan_que_ya_fallaba_no_impide_cambiar_el_corte(datos):
    abierta = plan.aplicar_corte(datos, "2026-09")

    assert planes_que_dejarian_de_calcularse(abierta, datos, [guardado(total("T3", 2500))]) == []


def test_ca_07_01_sin_configurar_el_corte_es_automatico(cliente_admin, parquet_plan):
    datos = cliente_admin.get(RUTA).json()["data"]

    assert (datos["periodo"], datos["vigente"], datos["ultimo_real"]) == (None, "2026-10", "2026-10")
    assert datos["disponibles"] == [f"2026-{m:02d}" for m in range(1, 11)]
    assert datos["se_puede_guardar"] is False


def test_ca_07_05_el_planner_no_consulta_ni_cambia_el_corte(cliente, parquet_plan):
    assert cliente.get(RUTA).status_code == 403
    assert cliente.put(RUTA, json={"periodo": "2026-08", "version": 0}).status_code == 403


def test_sin_base_configurada_guardar_responde_503(cliente_admin, parquet_plan):
    assert cliente_admin.put(RUTA, json={"periodo": "2026-08", "version": 0}).status_code == 503


def test_un_periodo_mal_escrito_se_rechaza_en_la_frontera(cliente_admin, parquet_plan):
    assert cliente_admin.put(RUTA, json={"periodo": "2026-13", "version": 0}).status_code == 400


@pytest.mark.integracion
class TestContraSqlServer:
    @pytest.fixture(autouse=True)
    def preparar(self, cliente_bd, sesion_bd, parquet_plan, datos, monkeypatch):
        datos.to_parquet(plan.ruta_base(str(parquet_plan)), index=False)
        monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
        app.dependency_overrides[get_current_user] = lambda: {"username": "ana", "roles": [roles.ADMINISTRADOR, roles.PLANNER]}
        sesion_bd.execute(delete(CorteReales))
        sesion_bd.execute(delete(Plan))
        self.cliente = cliente_bd

    def guardar(self, periodo, version=0):
        return self.cliente.put(RUTA, json={"periodo": periodo, "version": version})

    def cerrados(self):
        return sum(self.cliente.post("/api/Planeacion/calcular", json={"contexto": CONTEXTO, "operaciones": []}).json()["data"]["cerrados"])

    def test_ca_07_02_el_corte_guardado_rige_los_calculos_y_vuelve_a_automatico(self):
        assert self.guardar("2026-08").json()["data"]["vigente"] == "2026-08"
        assert self.cerrados() == 8

        assert self.guardar(None, version=1).json()["data"]["vigente"] == "2026-10"
        assert self.cerrados() == 10

    def test_ca_07_06_guardar_sobre_una_version_anterior_responde_409(self):
        self.guardar("2026-08")

        respuesta = self.guardar("2026-07")

        assert respuesta.status_code == 409 and "recargue" in respuesta.json()["message"]
        assert self.cerrados() == 8

    def test_un_mes_sin_real_no_se_puede_cerrar(self):
        assert self.guardar("2026-11").status_code == 400

    def guardar_plan(self, operacion):
        plan_2026 = {"contexto": CONTEXTO, "operaciones": [operacion.model_dump(mode="json")], "version": 0}
        assert self.cliente.put("/api/Planeacion/planes", json={"planes": [plan_2026]}).status_code == 200

    def test_ca_07_04_cierra_un_mes_con_una_cifra_guardada(self):
        self.guardar("2026-08")
        self.guardar_plan(fijar({9: 5000}))

        assert self.guardar(None, version=1).status_code == 200
        assert self.cerrados() == 10

    def test_ca_07_04_no_cierra_un_mes_que_vuelve_imposible_un_total_guardado(self):
        self.guardar("2026-08")
        self.guardar_plan(total("T3", 2500))

        respuesta = self.guardar(None, version=1)

        assert respuesta.status_code == 409 and "menor que lo ya fijado o cerrado" in respuesta.json()["message"]
        assert self.cerrados() == 8
