import pytest

from modules.asistente import llm

CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


@pytest.fixture
def proveedor(monkeypatch, cliente_falso):
    falso = cliente_falso(orquestador=[[("delegar_planificador", {"continua": False})], [("conversar", {"motivo": "gracias"})]], planificador=[
        [("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "periodos": [{"alcance": "ano", "total": 15}]})]])
    monkeypatch.setattr(llm, "crear_cliente", lambda _: falso)


def test_el_planner_conversa_con_el_asistente_y_su_respuesta_sirve_de_historial(cliente, parquet_plan, proveedor):
    respuesta = cliente.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "fija la participación de Marca A en 15 %"})

    assert respuesta.status_code == 200
    datos = respuesta.json()["data"]
    assert datos["propuesta"]["simulacion"]["valida"] is True
    anterior = {"mensaje": "fija la participación de Marca A en 15 %", "acciones": datos["acciones"]}
    siguiente = cliente.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "gracias", "historial": [anterior]})
    assert siguiente.json()["data"]["acciones"] == [{"agente": "orquestador", "herramienta": "conversar", "parametros": {"motivo": "gracias"}}]


@pytest.mark.parametrize("cambio", [
    {"mensaje": "x" * 501},
    {"historial": [{"mensaje": "hola"}] * 7},
    {"historial": [{"mensaje": "hola", "acciones": [{"agente": "otro", "herramienta": "x"}]}]},
    {"historial": [{"mensaje": "hola", "acciones": [{"agente": "analista", "herramienta": "x", "parametros": {"a": "x" * 10_001}}]}]},
])
def test_una_solicitud_fuera_de_los_limites_se_rechaza(cliente, parquet_plan, cambio):
    respuesta = cliente.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "hola", **cambio})

    assert respuesta.status_code == 400


def test_sin_rol_planner_responde_403(cliente_admin, parquet_plan):
    assert cliente_admin.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "hola"}).status_code == 403
