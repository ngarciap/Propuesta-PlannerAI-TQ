import pytest

from core.config import settings


@pytest.fixture
def directorio_parquet(monkeypatch, tmp_path):
    monkeypatch.setattr(settings, "BE_PARQUET_DIR", str(tmp_path))
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_MOCK")
    return tmp_path


def test_el_administrador_carga_csv_y_cualquier_rol_lee_las_filas_crudas(cliente_admin, directorio_parquet):
    csv = "canal,marca,venta\nDROGUERÍA,Marca A,100.5\nCOMERCIAL,Marca B,\n".encode("utf-8")

    carga = cliente_admin.post("/api/ParquetUpload/cargar-base", files={"archivo": ("base.csv", csv, "text/csv")})
    datos = cliente_admin.get("/api/ParquetUpload/datos-crudos")

    assert carga.status_code == 200
    assert carga.json()["data"] == {"filas": 2, "columnas": ["canal", "marca", "venta"]}
    assert (directorio_parquet / "data" / "base_plana.parquet").exists()
    assert datos.json()["data"]["filas"] == [
        {"canal": "DROGUERÍA", "marca": "Marca A", "venta": 100.5},
        {"canal": "COMERCIAL", "marca": "Marca B", "venta": None},
    ]


def test_un_usuario_sin_rol_de_administrador_no_reemplaza_la_base(cliente, directorio_parquet):
    respuesta = cliente.post("/api/ParquetUpload/cargar-base", files={"archivo": ("base.csv", b"a\n1\n", "text/csv")})

    assert respuesta.status_code == 403
    assert not (directorio_parquet / "data").exists()


def test_rechaza_formato_no_soportado(cliente_admin, directorio_parquet):
    respuesta = cliente_admin.post("/api/ParquetUpload/cargar-base", files={"archivo": ("base.txt", b"x", "text/plain")})

    assert respuesta.status_code == 400
    assert respuesta.json()["success"] is False
    assert not (directorio_parquet / "data").exists()


def test_fuera_de_fase_mock_el_modulo_no_responde(cliente_admin, directorio_parquet, monkeypatch):
    monkeypatch.setattr(settings, "BE_USE_MOCK", "BACK_DB")

    assert cliente_admin.get("/api/ParquetUpload/datos-crudos").status_code == 404


def test_un_archivo_por_encima_del_tope_se_rechaza_sin_procesarlo(cliente_admin, directorio_parquet, monkeypatch):
    monkeypatch.setattr(settings, "BE_MAX_ARCHIVO_MB", 1)
    grande = b"a\n" + b"1\n" * (600 * 1024)

    respuesta = cliente_admin.post("/api/ParquetUpload/cargar-base", files={"archivo": ("base.csv", grande, "text/csv")})

    assert respuesta.status_code == 413
    assert not (directorio_parquet / "data").exists()


def test_las_cargas_seguidas_desde_la_misma_ip_se_limitan(cliente_admin, directorio_parquet):
    respuestas = [cliente_admin.post("/api/ParquetUpload/cargar-base", files={"archivo": ("base.txt", b"x", "text/plain")}).status_code
                  for _ in range(25)]

    assert respuestas[0] == 400
    assert respuestas[-1] == 429


def test_datos_crudos_sin_base_cargada_responde_404(cliente, directorio_parquet):
    respuesta = cliente.get("/api/ParquetUpload/datos-crudos")

    assert respuesta.status_code == 404
    assert respuesta.json()["message"] == "Base plana no cargada. Use POST /cargar-base primero."
