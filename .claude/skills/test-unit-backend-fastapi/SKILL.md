---
name: test-unit-backend-fastapi
description: Skill para escribir las pruebas pytest del backend FastAPI — schemas, routers con dependency_overrides, cálculos del tablero y services contra SQL Server dentro de una transacción que se revierte. Usar al completar la implementación de un router, service, schema o cálculo FastAPI.
---

# Pruebas del backend (pytest)

## Infraestructura de la plantilla

| Archivo | Qué aporta |
|---------|-----------|
| `requirements-dev.in` → `requirements-dev.txt` | `requirements.in` + `pytest` + `pytest-cov` + `httpx2` (cliente de `TestClient` en Starlette 1.x); el `.txt` es generado con versiones exactas (README del API) |
| `pytest.ini` | `pythonpath = .` (imports `core.`, `modules.`…), `--import-mode=importlib` y el marcador `integracion`, excluido por defecto |
| `tests/conftest.py` | Fixtures `cliente`, `cliente_anonimo`, `sesion_bd`, `cliente_bd`, el usuario `USUARIO_PRUEBA` y la propiedad `suite=integracion` en el JUnit de cada prueba de integración |
| `.coveragerc` | Cobertura sobre el API, sin `tests/` ni migraciones |
| `tests/test_autorizacion.py` | Recorre el OpenAPI: toda operación bajo `/api/` exige Bearer, salvo las de `OPERACIONES_PUBLICAS` |

Fixtures:

| Fixture | Autenticación | Base de datos |
|---------|---------------|---------------|
| `cliente` | `get_current_user` devuelve `USUARIO_PRUEBA` | `get_db` entrega `None`: la prueba sustituye el service |
| `cliente_anonimo` | Real, con `BE_AUTH_DISABLED=False`: sin token responde 401 | Sin sustituir |
| `sesion_bd` | — | Sesión sobre SQL Server con las migraciones aplicadas, dentro de una transacción que se revierte al terminar |
| `cliente_bd` | Como `cliente` | `get_db` entrega `sesion_bd` |

El `TestClient` se crea sin `with`, así que el ciclo de vida de `main.py` no corre: las pruebas unitarias no migran ni abren conexiones.
`sesion_bd` aplica las migraciones una vez por sesión de pytest; cada `commit` del service solo cierra un savepoint, y nada queda en la base.

## Comandos

```bash
cd <Proyecto>.API
pip install -r requirements-dev.txt
pytest                      # unitarias: sin base de datos
```

Las de integración corren contra la base de pruebas `<BE_DB_NAME>_pruebas`, nunca contra DESA ni producción.
`scripts/entorno_demo.py --base` la crea en el servidor del `.env.local` si falta, la migra e imprime su nombre. El servidor y las
credenciales siguen saliendo del `.env.local`; solo se cambian la base y el modo:

```bash
BE_USE_MOCK=BACK_DB BE_DB_NAME=$(python ../scripts/entorno_demo.py --base | tail -1) pytest -m integracion
```

```powershell
$env:BE_USE_MOCK='BACK_DB'; $env:BE_DB_NAME=(python ..\scripts\entorno_demo.py --base | Select-Object -Last 1)
pytest -m integracion
```

`informe_pruebas.py --integracion` hace lo mismo por su cuenta.

Las pruebas corren en segundos; lo que tarda es arrancar el intérprete e importar pandas y SQLAlchemy (en equipos con antivirus que
escanea cada archivo, 25 a 35 s por invocación). Para pagar ese costo una sola vez:

```bash
pytest tests/modules/mi_modulo                   # mientras se desarrolla: solo la carpeta que se está tocando
pytest -m "integracion or not integracion"       # unitarias e integración en una sola corrida
```

Sin `BE_DB_USER` ni `BE_DB_PASS` la conexión usa la autenticación de Windows. Con `BACK_MOCK` las pruebas de integración se omiten.

## Qué se prueba y dónde

```
tests/
├── conftest.py
├── test_autorizacion.py
└── modules/<modulo>/
    ├── test_schemas.py     ← unitaria
    ├── test_router.py      ← unitaria: `cliente` + service sustituido
    ├── test_calculos.py    ← unitaria: cálculo del tablero sobre un DataFrame armado a mano
    └── test_service.py     ← integración: `sesion_bd`
```

| Capa | Tipo | Cómo |
|------|------|------|
| Schema Pydantic | Unitaria | `model_validate` y `pytest.raises(ValidationError)` |
| Router | Unitaria | `cliente` y `monkeypatch` sobre el método del service: status, cuerpo `ApiResponse`, 400/401/404 |
| Cálculo del tablero | Unitaria | Datos mínimos que fuercen cada regla de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md) |
| Service CRUD | Integración | `sesion_bd`: la consulta corre contra SQL Server real |
| Router + service | Integración | `cliente_bd`, cuando importa el recorrido completo |

El service no se prueba con un `Session` simulado: el mock solo comprueba que se llamó `add` o `scalars`, no que la consulta funcione en SQL Server.

Particularidades de la API que las pruebas deben esperar:

- Un error de validación responde **400**, no 422: el manejador global de `main.py` lo convierte a `{"data": null, "message": "body -> campo: ...", "success": false}`.
- Una `HTTPException` responde `{"data": null, "message": detail, "success": false}`.
- `creadoPor` y `actualizadoPor` los fija `get_current_user` con el usuario del token: con `cliente_bd`, que reemplaza esa dependencia, quedan en `"system"`.
- Todo endpoint cuenta para el límite general por IP (`BE_LIMITE_GENERAL`); `conftest.py` lo reinicia antes de cada prueba.
- Un endpoint público nuevo se agrega a `OPERACIONES_PUBLICAS` en `tests/test_autorizacion.py`; cualquier otro sin `Depends(get_current_user)` falla esa prueba.

## Ejemplos

Para la entidad de [implementacion-microservicio](../implementacion-microservicio/SKILL.md):

```python
# tests/modules/nombre_entidad/test_schemas.py
import pytest
from pydantic import ValidationError

from modules.nombre_entidad.schemas import NombreEntidadCreate, NombreEntidadUpdate


def test_crear_exige_nombre():
    with pytest.raises(ValidationError) as error:
        NombreEntidadCreate.model_validate({})

    assert [e["loc"] for e in error.value.errors()] == [("nombre",)]


@pytest.mark.parametrize("nombre", ["", "x" * 201], ids=["vacio", "201_caracteres"])
def test_crear_rechaza_nombre_fuera_de_rango(nombre):
    with pytest.raises(ValidationError):
        NombreEntidadCreate(nombre=nombre)


def test_actualizar_solo_lleva_los_campos_enviados():
    assert NombreEntidadUpdate(isActive=False).model_dump(exclude_unset=True) == {"isActive": False}
```

```python
# tests/modules/nombre_entidad/test_router.py
from types import SimpleNamespace

from modules.nombre_entidad.service import NombreEntidadService


def test_obtener_registro_inexistente_responde_404(cliente, monkeypatch):
    monkeypatch.setattr(NombreEntidadService, "find_one", lambda db, id_val: None)

    respuesta = cliente.get("/api/NombreEntidad/obtenerregistro/99")

    assert respuesta.status_code == 404
    assert respuesta.json() == {"data": None, "message": "Registro no encontrado", "success": False}


def test_crear_registro_con_nombre_vacio_responde_400(cliente):
    respuesta = cliente.post("/api/NombreEntidad/crearregistro", json={"nombre": ""})

    assert respuesta.status_code == 400
    assert respuesta.json()["message"].startswith("body -> nombre:")


def test_actualizar_registro_devuelve_true(cliente, monkeypatch):
    recibido = {}

    def actualizar(db, id_val, schema):
        recibido.update(id=id_val, cambios=schema.model_dump(exclude_unset=True))
        return SimpleNamespace(id=id_val)

    monkeypatch.setattr(NombreEntidadService, "update", actualizar)

    respuesta = cliente.put("/api/NombreEntidad/actualizarregistro/7", json={"isActive": False})

    assert respuesta.json()["data"] is True
    assert recibido == {"id": 7, "cambios": {"isActive": False}}
```

```python
# tests/modules/nombre_entidad/test_service.py
import pytest

from modules.nombre_entidad.schemas import NombreEntidadCreate, NombreEntidadUpdate
from modules.nombre_entidad.service import NombreEntidadService

pytestmark = pytest.mark.integracion


def test_crear_asigna_id_y_auditoria(sesion_bd):
    entidad = NombreEntidadService.create(sesion_bd, NombreEntidadCreate(nombre="Línea Ñ"))

    assert entidad.id > 0
    assert entidad.creadoPor == "system"
    assert NombreEntidadService.find_one(sesion_bd, entidad.id).nombre == "Línea Ñ"


def test_actualizar_conserva_los_campos_no_enviados(sesion_bd):
    entidad = NombreEntidadService.create(sesion_bd, NombreEntidadCreate(nombre="Original"))

    NombreEntidadService.update(sesion_bd, entidad.id, NombreEntidadUpdate(isActive=False))

    assert (entidad.nombre, entidad.isActive) == ("Original", False)


def test_eliminar_inexistente_devuelve_false(sesion_bd):
    assert NombreEntidadService.remove(sesion_bd, -1) is False


def test_crear_y_listar_por_la_api(cliente_bd):
    creado = cliente_bd.post("/api/NombreEntidad/crearregistro", json={"nombre": "Desde la API"}).json()["data"]

    registros = cliente_bd.get("/api/NombreEntidad/obtenerregistros").json()["data"]

    assert creado["id"] in [r["id"] for r in registros]
```

Para el tablero BI, las reglas de cálculo se prueban sobre `armar_tablero` ([viz-backend-query](../viz-backend-query/SKILL.md)), que es el
mismo en FASE DESA y FASE OPT: recibe las sumas por línea, marca y período, sin base de datos. Los datos se arman para que cada regla dé un
resultado distinto de su error típico: el promedio de los ratios de las marcas (45 %) no coincide con el ratio recalculado de la línea (100 %).

```python
# tests/modules/[modulo]/test_calculos.py
import pandas as pd

from modules.[modulo].service import armar_tablero

OPCIONES = {"canal": ["COMERCIAL", "DROGUERÍA"], "linea": ["OTC"], "marca": ["Marca A", "Marca B"]}
SUMAS = pd.DataFrame(
    [
        ("OTC", "Marca A", 202610, 90.0, 100.0),
        ("OTC", "Marca B", 202610, 10.0, 0.0),
        ("OTC", "Marca A", 202510, 50.0, 0.0),
    ],
    columns=["linea", "marca", "periodo", "valor_real", "valor_ppto"],
)


def _marca(tablero, nombre):
    return next(m for m in tablero["lineas"][0]["marcas"] if m["nombre"] == nombre)


def test_el_ratio_de_la_linea_se_recalcula_con_sus_sumas():
    linea = armar_tablero(SUMAS, 202610, OPCIONES)["lineas"][0]["mes"]

    assert (linea["real"], linea["presupuesto"], linea["cumplPct"]) == (100.0, 100.0, 100.0)


def test_denominador_cero_da_cero():
    marca_b = _marca(armar_tablero(SUMAS, 202610, OPCIONES), "Marca B")["mes"]

    assert (marca_b["cumplPct"], marca_b["crecimientoPct"]) == (0.0, 0.0)


def test_el_crecimiento_compara_contra_el_mismo_mes_del_anio_anterior():
    assert _marca(armar_tablero(SUMAS, 202610, OPCIONES), "Marca A")["mes"]["crecimientoPct"] == 80.0


def test_el_historico_rellena_con_cero_los_meses_sin_dato():
    historico = _marca(armar_tablero(SUMAS, 202610, OPCIONES), "Marca B")["historico"]

    assert historico == [
        {"label": "Jul 26", "valor": 0.0},
        {"label": "Ago 26", "valor": 0.0},
        {"label": "Sep 26", "valor": 0.0},
        {"label": "Oct 26", "valor": 10.0},
    ]


def test_sin_datos_responde_sin_lineas_y_con_totales_en_cero():
    tablero = armar_tablero(SUMAS.iloc[0:0], 202610, OPCIONES)

    assert tablero["lineas"] == []
    assert tablero["totales"]["mes"] == {"real": 0.0, "presupuesto": 0.0, "cumplPct": 0.0, "crecimientoPct": 0.0}
```

La agregación (qué hechos entran a las sumas) se prueba en la fase que corresponde. En FASE DESA es una consulta a SQL Server: prueba de
integración con `sesion_bd`, sobre un período y unos ids que no existen en la base, para no depender de lo que ya tenga.

```python
# tests/modules/[modulo]/test_consulta.py
import pytest

from modules.[modulo].models import DimCanal, DimMarca, DimPais, VentasFact
from modules.[modulo].schemas import TableroQueryRequest
from modules.[modulo].service import calcular_tablero

pytestmark = pytest.mark.integracion

CIERRE = 209912


@pytest.fixture
def hechos(sesion_bd):
    sesion_bd.add_all([
        DimCanal(id=-1, nombre="PRUEBA COMERCIAL"),
        DimCanal(id=-2, nombre="PRUEBA DROGUERÍA"),
        DimPais(id=-1, nombre="PRUEBA"),
        DimMarca(id=-1, nombre="PRUEBA Marca A", terapia="PRUEBA", linea="PRUEBA OTC"),
    ])
    sesion_bd.flush()
    sesion_bd.add_all([
        VentasFact(periodo=CIERRE, id_metrica=1, id_canal=-1, id_pais=-1, id_marca=-1, valor_real=30, valor_ppto=40),
        VentasFact(periodo=CIERRE, id_metrica=1, id_canal=-2, id_pais=-1, id_marca=-1, valor_real=70, valor_ppto=60),
        VentasFact(periodo=CIERRE, id_metrica=2, id_canal=-1, id_pais=-1, id_marca=-1, valor_real=999, valor_ppto=999),
    ])
    sesion_bd.flush()
    return sesion_bd


def _tablero(sesion, **parametros):
    return calcular_tablero(sesion, TableroQueryRequest.model_validate({"periodo": CIERRE, **parametros}))


def test_suma_solo_la_metrica_de_venta(hechos):
    assert _tablero(hechos)["totales"]["mes"]["real"] == 100.0


def test_el_filtro_se_aplica_en_la_consulta(hechos):
    tablero = _tablero(hechos, filtros={"canal": ["PRUEBA COMERCIAL"]})

    assert (tablero["totales"]["mes"]["real"], tablero["totales"]["mes"]["presupuesto"]) == (30.0, 40.0)
```

En FASE OPT, el `calcular_tablero` sobre el L1 ([opt-calculos-eficientes-ram](../opt-calculos-eficientes-ram/SKILL.md)) reemplaza la
consulta: `test_consulta.py` se borra con ella y la prueba de agregación pasa a ser unitaria, con un L1 armado en memoria. Las pruebas de
`armar_tablero` no cambian.

```python
# tests/modules/[modulo]/test_calculos_l1.py
import pandas as pd
import pytest

from common.cache_tablero import DatosL1
from modules.[modulo].schemas import TableroQueryRequest
from modules.[modulo].service import calcular_tablero

COLUMNAS = ["periodo", "id_metrica", "canal", "linea", "marca", "valor_real", "valor_ppto"]
HECHOS = [
    (202610, 1, "DROGUERÍA", "OTC", "Marca A", 90.0, 100.0),
    (202610, 1, "COMERCIAL", "OTC", "Marca B", 10.0, 0.0),
    (202610, 2, "DROGUERÍA", "OTC", "Marca A", 999.0, 999.0),
]


@pytest.fixture
def l1():
    facts = pd.DataFrame(HECHOS, columns=COLUMNAS).astype({d: "category" for d in ["canal", "linea", "marca"]})
    opciones = {d: sorted(facts[d].cat.categories) for d in ["canal", "linea", "marca"]}
    return DatosL1(facts=facts, metadata={"periodo_cierre": 202610, "opciones": opciones}, version=None)


def _tablero(l1, **parametros):
    return calcular_tablero(l1, TableroQueryRequest.model_validate(parametros))


def test_suma_solo_la_metrica_de_venta(l1):
    assert _tablero(l1)["totales"]["mes"]["real"] == 100.0


def test_el_filtro_restringe_los_hechos_y_el_total(l1):
    tablero = _tablero(l1, filtros={"canal": ["COMERCIAL"]})

    assert [m["nombre"] for m in tablero["lineas"][0]["marcas"]] == ["Marca B"]
    assert tablero["totales"]["mes"]["real"] == 10.0
```

## Reglas

- Una prueba verifica un comportamiento; su nombre lo dice (`test_eliminar_inexistente_devuelve_false`). Sin docstrings que lo repitan.
- Estructura Arrange / Act / Assert separada por líneas en blanco, sin comentarios que la titulen.
- Las pruebas no dependen del orden ni de datos previos en la base: cada una crea lo que usa.
- `monkeypatch` sustituye el método del service en las pruebas de router; no se agrega `pytest-mock`.
- Los datos de prueba son sintéticos: nunca datos de clientes ni de empleados.

## Trazabilidad con la especificación

Cada `CA` del `PAN` y cada `CV` de muestra del `MOD` (skill `especificacion-funcional`) que el backend puede verificar tiene una prueba que
lo cita en su nombre; el informe del cambio y el validador los cruzan por ahí:

```python
def test_ca_02_03_el_resumen_lista_las_filas_rechazadas(cliente): ...
def test_cv_02_01_el_cumplimiento_de_la_linea_se_recalcula(): ...
```

- Los `CV` de muestra corren sobre `armar_tablero` con los datos sintéticos del caso y comparan contra el valor calculado a mano.
- Los `CV` de conciliación son de integración (`@pytest.mark.integracion`) y comparan contra el reporte de referencia con la tolerancia
  del caso.
- Los `CV` de regresión comparan contra la captura guardada.
- Los `CA` de comportamiento visible que el backend no decide se prueban en el frontend o en E2E.

Los hallazgos se reportan con su severidad: un endpoint sin `Depends(get_current_user)` que no sea público por diseño es `CRITICAL`.
