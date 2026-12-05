CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


def test_el_planner_conversa_con_el_asistente(cliente, parquet_plan):
    respuesta = cliente.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "fija la participación de Marca A en 15 %"})

    assert respuesta.status_code == 200
    assert respuesta.json()["data"]["propuesta"]["simulacion"]["valida"] is True


def test_un_mensaje_demasiado_largo_se_rechaza(cliente, parquet_plan):
    respuesta = cliente.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "x" * 501})

    assert respuesta.status_code == 400


def test_sin_rol_planner_responde_403(cliente_admin, parquet_plan):
    assert cliente_admin.post("/api/Asistente/mensaje", json={"contexto": CONTEXTO, "mensaje": "hola"}).status_code == 403
