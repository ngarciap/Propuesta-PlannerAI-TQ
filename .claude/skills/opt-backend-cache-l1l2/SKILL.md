---
name: opt-backend-cache-l1l2
description: Skill de FASE OPT que implementa en el backend FastAPI un caché en memoria de 2 niveles para tableros BI con datasets de 1M+ filas — L1 con los hechos en un DataFrame columnar de pandas y L2 con los resultados por combinación de filtros — que se recarga solo cuando el ETL registra un cargue en FECHA_CARGUE. Usar cuando el endpoint del tablero supera 500 ms leyendo SQL Server en cada request.
---

# Caché L1 + L2 para tableros BI (FASE OPT)

**Prerequisito:** FASE DESA estable (`viz-backend-query`) y el endpoint `POST /tablero` por encima de 500 ms. Las reglas de cálculo siguen la skill
`reglas-calculo-bi`; cómo calcular rápido sobre el L1 está en `opt-calculos-eficientes-ram`.

**Antes de tocar el cálculo**, se toma el `CV` de regresión de cada `IND` (skill `especificacion-funcional`): la respuesta de FASE DESA
para un conjunto de combinaciones de filtros sobre los datos sintéticos, guardada como captura en las pruebas (`captura_tablero.json.gz`).
Después de optimizar, la misma prueba compara contra esa captura y debe dar 0 diferencias.

## Arquitectura

| Nivel | Contenido | Se llena | Se descarta |
|---|---|---|---|
| **L1** | Los hechos del tablero en un `DataFrame` de pandas, con las dimensiones como `category` | Al arrancar el worker y en cada cargue nuevo | Al recargar, se reemplaza completo |
| **L2** | `clave(parámetros del request) → respuesta ya calculada` | En cada combinación de filtros nueva | Al recargar el L1, y entero al llegar a `MAX_L2` entradas |

- **Versión de los datos** = `MAX(FECHA)` de `FECHA_CARGUE` (tabla de la plantilla, `modules/cargue/models.py`). El ETL inserta una fila al terminar cada cargue;
  cada worker consulta esa fecha cada 2 minutos y recarga cuando cambia.
- **Un caché por worker.** En producción la API corre con `gunicorn -w 4`: cada worker es un proceso con su propio L1, su propio L2 y su propio polling. La RAM
  del L1 se multiplica por el número de workers.
- **Por qué pandas y no una lista de objetos.** Medido con 1M filas (5 dimensiones, 4 valores numéricos):

| Representación del L1 | RAM por worker | Con 4 workers |
|---|---|---|
| Lista de `dict` | 631 MB | ~2,5 GB |
| `DataFrame` con dimensiones `category` | 36 MB | ~145 MB |

## Paso 1 — Caché genérico (`common/cache_tablero.py`)

Una sola implementación para todos los tableros del repositorio:

```python
import asyncio
import hashlib
import json
import logging
import threading
from dataclasses import dataclass
from datetime import datetime
from typing import Any, Callable, Optional

import pandas as pd
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import SQLAlchemyError

from core.database import engine
from modules.cargue.models import FechaCargue

logger = logging.getLogger(__name__)

MAX_L2 = 200
INTERVALO_POLLING_S = 120


@dataclass(frozen=True)
class DatosL1:
    facts: pd.DataFrame
    metadata: dict[str, Any]
    version: Optional[datetime]


def version_cargue() -> Optional[datetime]:
    with engine.connect() as conexion:
        return conexion.scalar(select(func.max(FechaCargue.fecha)))


def clave_l2(parametros: BaseModel) -> str:
    def normalizar(valor: Any) -> Any:
        if isinstance(valor, dict):
            return {k: normalizar(v) for k, v in valor.items()}
        if isinstance(valor, list):
            return sorted(normalizar(v) for v in valor)
        return valor

    contenido = json.dumps(normalizar(parametros.model_dump(mode="json")), sort_keys=True)
    return hashlib.sha256(contenido.encode()).hexdigest()


class CacheTablero:
    def __init__(self, nombre: str, cargar: Callable[[], tuple[pd.DataFrame, dict[str, Any]]]):
        self._nombre = nombre
        self._cargar = cargar
        self._estado: Optional[tuple[DatosL1, dict[str, Any]]] = None
        self._recarga = threading.Lock()

    def recargar(self) -> None:
        with self._recarga:
            version = version_cargue()
            facts, metadata = self._cargar()
            self._estado = (DatosL1(facts, metadata, version), {})
        logger.info(
            "Caché %s recargado: %d filas, %.0f MB, versión %s",
            self._nombre, len(facts), facts.memory_usage(deep=True).sum() / 1e6, version,
        )

    def consultar(self, parametros: BaseModel, calcular: Callable[[DatosL1], Any]) -> Any:
        l1, l2 = self._estado
        clave = clave_l2(parametros)
        resultado = l2.get(clave)
        if resultado is None:
            resultado = calcular(l1)
            if len(l2) >= MAX_L2:
                l2.clear()
            l2[clave] = resultado
        return resultado

    def estado(self) -> dict[str, Any]:
        l1, l2 = self._estado
        return {
            "version": l1.version,
            "filas": len(l1.facts),
            "megabytes": round(float(l1.facts.memory_usage(deep=True).sum()) / 1e6, 1),
            "entradasL2": len(l2),
        }

    async def vigilar(self) -> None:
        while True:
            await asyncio.sleep(INTERVALO_POLLING_S)
            try:
                version = await asyncio.to_thread(version_cargue)
                if version is not None and version != self._estado[0].version:
                    await asyncio.to_thread(self.recargar)
            except SQLAlchemyError:
                logger.exception("Caché %s: no se pudo verificar o recargar; sigue con la versión anterior", self._nombre)
```

- `_estado` guarda L1 y L2 en una sola tupla que se reemplaza de una vez: un request que empezó con el L1 anterior escribe en el L2 anterior, que ya nadie lee.
  Nunca mezcla datos de dos cargues.
- La versión se lee **antes** de cargar: si el ETL termina mientras se carga, la versión nueva es mayor que la guardada y el siguiente ciclo recarga otra vez.
- Una falla de recarga deja el L1 vigente y se reintenta en el siguiente ciclo.

## Paso 2 — Cargador del tablero (`modules/[modulo]/service.py`)

Una consulta sobre los modelos de FASE DESA (`viz-backend-query`) que trae los hechos con las dimensiones ya resueltas. Se lee por lotes y cada lote
se convierte a tipos compactos antes de unirlos, para que el pico de RAM al cargar sea de un lote y no de todo el dataset como objetos de Python:

```python
import numpy as np
import pandas as pd
from pandas.api.types import union_categoricals
from sqlalchemy import select

from common.cache_tablero import CacheTablero
from core.database import engine
from modules.[modulo].models import DimCanal, DimMarca, DimPais, VentasFact

CONSULTA_FACTS = (
    select(
        VentasFact.periodo, VentasFact.id_metrica, DimCanal.nombre.label("canal"), DimPais.nombre.label("pais"),
        DimMarca.linea, DimMarca.terapia, DimMarca.nombre.label("marca"), VentasFact.valor_real, VentasFact.valor_ppto,
    )
    .join(DimCanal, DimCanal.id == VentasFact.id_canal)
    .join(DimPais, DimPais.id == VentasFact.id_pais)
    .join(DimMarca, DimMarca.id == VentasFact.id_marca)
)
DIMENSIONES = ["canal", "pais", "linea", "terapia", "marca"]
TAMANO_LOTE = 50_000


def _compactar(lote: pd.DataFrame) -> pd.DataFrame:
    lote.columns = lote.columns.str.lower()
    lote[VALORES] = lote[VALORES].astype("float64").fillna(0.0)
    return lote.astype({**{d: "category" for d in DIMENSIONES}, "periodo": "int32", "id_metrica": "int16"})


def cargar_facts() -> tuple[pd.DataFrame, dict]:
    with engine.connect() as conexion:
        lotes = [_compactar(l) for l in pd.read_sql(CONSULTA_FACTS, conexion, chunksize=TAMANO_LOTE)]
    facts = pd.DataFrame({
        columna: union_categoricals([l[columna] for l in lotes]) if columna in DIMENSIONES
        else np.concatenate([l[columna].to_numpy() for l in lotes])
        for columna in lotes[0].columns
    })
    metadata = {
        "periodo_cierre": int(facts.loc[facts["id_metrica"] == ID_VENTA, "periodo"].max()),
        "opciones": {d: sorted(facts[d].cat.categories) for d in DIMENSIONES},
    }
    return facts, metadata


cache_tablero = CacheTablero("[modulo]", cargar_facts)
```

`ID_VENTA` y `VALORES` son las constantes de `service.py` de FASE DESA. `pd.concat` sobre lotes con categorías distintas devuelve columnas `object`:
por eso las dimensiones se unen con `union_categoricals`. El cierre es el último período con venta real, igual que en DESA: el presupuesto suele
cargarse hasta diciembre.

## Paso 3 — Endpoint

El cálculo (`calcular_tablero`, skill `opt-calculos-eficientes-ram`) recibe el L1 y los parámetros; el caché decide si lo ejecuta:

```python
@router.post("/tablero", response_model=ApiResponse[TableroResponse])
def obtener_tablero(query: TableroQueryRequest, current_user: dict = Depends(get_current_user)):
    data = cache_tablero.consultar(query, lambda l1: calcular_tablero(l1, query))
    return ApiResponse.ok(data=data)


@router.get("/cache-estado", response_model=ApiResponse[dict])
def estado_cache(current_user: dict = Depends(get_current_user)):
    return ApiResponse.ok(data={"pid": os.getpid(), **cache_tablero.estado()})
```

- El endpoint es `def` (no `async def`): el cálculo es CPU y FastAPI lo corre en su pool de hilos sin bloquear el event loop.
- `cache-estado` describe solo el worker que respondió; por eso incluye el `pid`.

## Paso 4 — Arranque (`main.py`)

El L1 se carga en el ciclo de vida, después de las migraciones y antes de atender:

```python
@asynccontextmanager
async def ciclo_de_vida(_app: FastAPI):
    vigilancias = []
    if settings.BE_USE_MOCK != "BACK_MOCK":
        await asyncio.to_thread(migrar)
        for cache in (cache_tablero,):
            await asyncio.to_thread(cache.recargar)
            vigilancias.append(asyncio.create_task(cache.vigilar()))
    yield
    for tarea in vigilancias:
        tarea.cancel()
```

- Si la carga falla al arrancar, el proceso no atiende, igual que con una migración fallida.
- La carga cuenta dentro del límite de arranque del contenedor (`WEBSITES_CONTAINER_START_TIME_LIMIT`, 230 s por defecto). Con 4 workers, los 4 leen la tabla al
  arrancar: mide el tiempo de carga en el log y sube el límite si hace falta.

## Recarga manual

No hay endpoint de invalidación: un request llega a un solo worker y los demás seguirían con datos viejos. Para forzar una recarga en todos, se inserta un
cargue:

```sql
INSERT INTO FECHA_CARGUE (ORIGEN) VALUES (N'MANUAL');
```

Cada worker la detecta en su siguiente ciclo de polling (máximo 2 minutos).

## RAM

- RAM del L1 ≈ `facts.memory_usage(deep=True)` (lo registra el log en cada recarga) × número de workers, más el L2 (`MAX_L2` respuestas por worker).
- Durante una recarga conviven el L1 viejo y el nuevo, más el lote que se está leyendo como objetos de Python.
- Si el total no cabe en el plan de App Service, reduce workers (`-w 2`) antes de complicar la arquitectura.

Medido contra SQL Server 2025 local con 1M filas (`DECIMAL(18,2)` en los valores, tres JOIN a dimensiones):

| Medida | Valor |
|---|---|
| L1 en RAM | 28 MB |
| Tiempo de carga | 14–37 s según la corrida |
| Pico de RAM adicional al cargar, lotes de 200k | +376 MB |
| Pico de RAM adicional al cargar, lotes de 50k | +50 MB, mismo tiempo |
| Detección de un cargue nuevo + recarga | ~1 intervalo de polling + tiempo de carga |
| Respuesta con L2 | 0,2 ms (sin L2: el tiempo de `calcular_tablero`) |

## Checklist

- [ ] `common/cache_tablero.py` existe una sola vez y todos los tableros lo usan
- [ ] Dimensiones del L1 en `category`, valores numéricos en `float64` sin nulos, `periodo` en `int32`
- [ ] El cargador lee por lotes y une las categorías con `union_categoricals`
- [ ] El L1 se carga en el ciclo de vida, después de `migrar`, y el polling se cancela al apagar
- [ ] La clave del L2 no depende del orden de los valores de los filtros
- [ ] El log de recarga muestra filas, MB y versión
- [ ] `cache-estado` exige autenticación

## Nunca

- ❌ Una lista de `dict` u objetos ORM como L1 (17 veces más RAM que el `DataFrame`, y se multiplica por los workers).
- ❌ Un endpoint de invalidación: solo invalida el worker que lo recibe.
- ❌ Endpoints sin `Depends(get_current_user)`, incluidos los de diagnóstico.
- ❌ `WITH (NOLOCK)` en la consulta de carga: puede leer un cargue a medias y dejarlo en caché hasta el siguiente.
- ❌ `async def` en el endpoint que calcula: bloquea el event loop del worker mientras dura el cálculo.
