from modules.herramientas.service import obtener_catalogo


def test_el_catalogo_trae_las_26_herramientas_del_prd_con_nombres_unicos():
    catalogo = obtener_catalogo()

    nombres = [h.nombre for h in catalogo.herramientas]
    assert catalogo.total == 26 == len(set(nombres))
    assert catalogo.disponibles + catalogo.planeadas == catalogo.total


def test_rn_108_disponible_es_la_que_un_agente_puede_usar():
    disponibles = {h.nombre for h in obtener_catalogo().herramientas if h.estado == "disponible"}

    assert disponibles == {
        "consultar_mercado", "analizar_competidores", "calcular_cobertura_historica", "evaluar_viabilidad", "explicar_forecast",
        "fijar_celdas", "fijar_restriccion", "redistribuir_marcas", "distribuir_total", "cambiar_modo_calculo", "registrar_evento", "navegar",
    }


def test_el_planner_lee_el_catalogo(cliente):
    respuesta = cliente.get("/api/Herramientas/catalogo")

    assert respuesta.status_code == 200
    assert respuesta.json()["data"]["total"] == 26


def test_sin_rol_planner_responde_403(cliente_admin):
    assert cliente_admin.get("/api/Herramientas/catalogo").status_code == 403
