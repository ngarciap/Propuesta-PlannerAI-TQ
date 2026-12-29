CONTEXTO = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}


def test_el_planner_recalcula_el_plan(cliente, parquet_plan):
    respuesta = cliente.post("/api/Planeacion/calcular", json={
        "contexto": CONTEXTO,
        "operaciones": [{"tipo": "fijar_celdas", "variable": "participacion", "entidad": "Marca A", "valores": {"1": 0.125}}],
    })

    assert respuesta.status_code == 200
    filas = {f["clave"]: f for f in respuesta.json()["data"]["filas"]}
    assert filas["marca|Marca A|evacuacion"]["valores"][0] == 125


def test_contextos_lista_paises_lineas_tipos_venta_y_anos(cliente, parquet_plan):
    datos = cliente.get("/api/Planeacion/contextos").json()["data"]

    assert datos == {
        "paises": ["Colombia"], "lineas": ["Analgésicos"], "tipos_venta": ["Comercial"], "anos": [2026, 2027],
        "mercados": [
            {"pais": "Colombia", "linea": "Analgésicos", "nombre": "M1", "marcas": ["Marca A", "Marca B"]},
            {"pais": "Colombia", "linea": "Analgésicos", "nombre": "M2", "marcas": ["Marca C"]},
        ],
        "inicial": {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": "M1", "marca": "Marca A"},
    }


def test_una_contradiccion_responde_422_con_el_motivo(cliente, parquet_plan):
    respuesta = cliente.post("/api/Planeacion/calcular", json={
        "contexto": CONTEXTO,
        "operaciones": [{"tipo": "redistribuir_marcas", "periodo": "ano", "focos": {"Marca A": 6000}, "total_linea": 5000}],
    })

    assert respuesta.status_code == 422
    assert "superan el total línea" in respuesta.json()["message"]


def test_un_contexto_sin_datos_responde_400(cliente, parquet_plan):
    respuesta = cliente.post("/api/Planeacion/calcular", json={"contexto": {**CONTEXTO, "pais": "Perú"}})

    assert respuesta.status_code == 400


def test_una_operacion_desconocida_se_rechaza_en_la_frontera(cliente, parquet_plan):
    respuesta = cliente.post("/api/Planeacion/calcular", json={"contexto": CONTEXTO, "operaciones": [{"tipo": "borrar_todo"}]})

    assert respuesta.status_code == 400


def test_simular_y_tablero_responden(cliente, parquet_plan):
    propuesta = [{"tipo": "registrar_evento", "entidad": "Marca A", "mes": 2, "nombre": "Llenado", "monto": 50}]

    simulacion = cliente.post("/api/Planeacion/simular", json={"contexto": CONTEXTO, "propuesta": propuesta})
    tablero = cliente.post("/api/Planeacion/tablero", json={"contexto": CONTEXTO, "vista": "inventario", "entidad": "Marca A"})

    assert simulacion.json()["data"]["valida"] is True
    assert tablero.json()["data"]["vista"] == "inventario"


def test_sin_rol_planner_responde_403(cliente_admin, parquet_plan):
    assert cliente_admin.post("/api/Planeacion/calcular", json={"contexto": CONTEXTO}).status_code == 403


def test_sin_datos_cargados_responde_404(cliente, monkeypatch, tmp_path):
    from core.config import settings
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))

    assert cliente.get("/api/Planeacion/contextos").status_code == 404
