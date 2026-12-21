from modules.herramientas.service import obtener_catalogo


def test_el_catalogo_trae_las_24_herramientas_del_prd_con_nombres_unicos():
    catalogo = obtener_catalogo()

    nombres = [h.nombre for h in catalogo.herramientas]
    assert catalogo.total == 24 == len(set(nombres))
    assert catalogo.disponibles + catalogo.planeadas == catalogo.total
    assert catalogo.disponibles == 5


def test_el_planner_lee_el_catalogo(cliente):
    respuesta = cliente.get("/api/Herramientas/catalogo")

    assert respuesta.status_code == 200
    assert respuesta.json()["data"]["total"] == 24


def test_sin_rol_planner_responde_403(cliente_admin):
    assert cliente_admin.get("/api/Herramientas/catalogo").status_code == 403
