---
name: viz-backend-query
description: "Skill de FASE DESA: lleva al backend FastAPI los cálculos que el tablero hacía en el navegador durante FASE MOCK y los resuelve contra SQL Server — SQL Server agrega con GROUP BY y pandas arma la jerarquía y los ratios sobre ese resultado. Incluye el inventario de los cálculos del MOCK y la validación de la migración. Usar cuando CONTRATO_BACKEND.md está aprobado y los datos están en SQL Server, o cuando un tablero todavía calcula en el navegador o recibe filas crudas."
---

# FASE DESA — Backend del tablero (FastAPI + SQL Server)

Los cálculos que en FASE MOCK corrían en el navegador pasan al backend, y la fuente de datos cambia del Parquet temporal a SQL Server. Al terminar,
el frontend solo hace fetch y render: con `USE_MOCK = false` el tablero funciona sin tocar un componente.

**Prerrequisitos**

1. El `PAN` y el `MOD` en estado `desa` (skill `especificacion-funcional`), con un `CV` de muestra por `IND`.
2. `CONTRATO_BACKEND.md` y los tipos TypeScript definitivos (skill `viz-revision-calculos`).
3. Las tablas Fact y Dim del modelo analítico (skill `modelo-analitico`) creadas con revisiones de Alembic y con datos.

Las fórmulas, la partición frontend/backend y el contrato `POST /api/[Modulo]/tablero` están en [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).

## Principio: SQL Server agrega, Python arma

Los hechos nunca viajan a Python. Una consulta agrupa por el nivel más bajo de la jerarquía y por los períodos que el tablero necesita, con los
filtros aplicados, y devuelve cientos o miles de filas. Sobre ese resultado, pandas pivota los períodos, sube por la jerarquía y calcula los ratios.

Medido con SQL Server local, 1M de filas en `VentasFact` y 150 marcas en la respuesta: 100–330 ms por request según los filtros, 45 KB de respuesta.
Si con el volumen real pasa de 500 ms, el siguiente paso es FASE OPT (`opt-backend-cache-l1l2`).

## Salida

```
modules/[modulo]/
├── models.py     ← tablas Fact y Dim (Base, sin auditoría)
├── schemas.py    ← espejo de los tipos TypeScript del contrato
├── service.py    ← consulta agregada + armado de la respuesta
└── router.py     ← POST /tablero
```

---

## Paso 1 — Inventario de los cálculos del MOCK

El MOCK calcula en el navegador, dentro del servicio del módulo, sobre las filas crudas. (Un prototipo de Branch B que nunca pasó a
filas crudas no tiene cálculos que migrar: el contrato es la forma de `mockData.ts`.)

Cada función de cálculo del frontend se registra con su equivalente en el backend; la tabla va en el PR:

| Función frontend | Archivo | Estado | Equivalente backend |
|---|---|---|---|
| `buildMetricasMes()` | `calculos.ts` | Migrada | `armar_tablero` → `metricas_mes` |
| `buildHistorico()` | `calculos.ts` | Migrada | `armar_tablero` (serie de `periodos_hasta`) |
| `formatearMoneda()` | `formatters.ts` | Queda en frontend | — |

Migra todo lo que recorre filas: sumas, ratios, YTD, históricos, crecimientos y opciones de filtro. El formato, el color de semáforo y el orden de
tabla quedan en el frontend (sección 4 de las reglas).

## Paso 2 — Modelos (`models.py`)

Las tablas analíticas heredan de `Base`, no de `AuditableBase`, y nacen con una revisión de Alembic (skill `migraciones-alembic`), también las que
llena el ETL. Como en DESA el ETL no llena la base de pruebas, `scripts/datos_demo.py` pasa a `MODELO = "sql"` con `TABLAS` y `filas`,
desde el mismo generador del MOCK para que las cifras no cambien (`AGENTS.md`, «Datos de demostración»). Los catálogos que nacen con
la revisión (datos iniciales) no van en `TABLAS`. Los nombres de columna siguen los de la tabla, como en `modules/cargue/models.py`:

```python
from sqlalchemy import Column, ForeignKey, Integer, Numeric, SmallInteger, Unicode

from common.base_model import Base


class DimCanal(Base):
    __tablename__ = "DimCanal"

    id = Column("ID_CANAL", Integer, primary_key=True, autoincrement=False)
    nombre = Column("NOMBRE", Unicode(100), nullable=False)


class DimPais(Base):
    __tablename__ = "DimPais"

    id = Column("ID_PAIS", Integer, primary_key=True, autoincrement=False)
    nombre = Column("NOMBRE", Unicode(100), nullable=False)


class DimMarca(Base):
    __tablename__ = "DimMarca"

    id = Column("ID_MARCA", Integer, primary_key=True, autoincrement=False)
    nombre = Column("NOMBRE", Unicode(100), nullable=False)
    terapia = Column("TERAPIA", Unicode(100), nullable=False)
    linea = Column("LINEA", Unicode(100), nullable=False)


class VentasFact(Base):
    __tablename__ = "VentasFact"

    periodo = Column("PERIODO", Integer, primary_key=True)
    id_metrica = Column("ID_METRICA", SmallInteger, primary_key=True)
    id_canal = Column("ID_CANAL", ForeignKey(DimCanal.id), primary_key=True)
    id_pais = Column("ID_PAIS", ForeignKey(DimPais.id), primary_key=True)
    id_marca = Column("ID_MARCA", ForeignKey(DimMarca.id), primary_key=True)
    valor_real = Column("VALOR_REAL", Numeric(18, 2), nullable=False)
    valor_ppto = Column("VALOR_PPTO", Numeric(18, 2), nullable=False)
```

## Paso 3 — Esquemas (`schemas.py`)

Cada tipo TypeScript del contrato tiene un modelo Pydantic con el mismo nombre y los mismos campos (camelCase):

| TypeScript | Pydantic |
|---|---|
| `number` | `float` (o `int` si el contrato dice entero, como `fechaCierre`) |
| `string` / `boolean` | `str` / `bool` |
| `T[]` | `List[T]` |
| `T \| null` | `Optional[T]` |

```python
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class MetricasMes(BaseModel):
    real: float = Field(..., description="Venta real del período de cierre")
    presupuesto: float = Field(..., description="Presupuesto del período de cierre")
    cumplPct: float = Field(..., description="real / presupuesto * 100; 0 si el presupuesto es 0")
    crecimientoPct: float = Field(..., description="Crecimiento contra el mismo mes del año anterior (M-12)")


class EntradaHistorico(BaseModel):
    label: str = Field(..., description="Período, p. ej. 'Ene 26'")
    valor: float


class MarcaRow(BaseModel):
    id: str
    nombre: str
    mes: MetricasMes
    historico: List[EntradaHistorico]


class LineaRow(BaseModel):
    id: str
    nombre: str
    mes: MetricasMes
    marcas: List[MarcaRow]


class Totales(BaseModel):
    mes: MetricasMes


class OpcionesFiltro(BaseModel):
    canales: List[str]
    lineas: List[str]
    marcas: List[str]


class TableroResponse(BaseModel):
    lineas: List[LineaRow]
    totales: Totales
    fechaCierre: int = Field(..., description="Período de cierre AAAAMM")
    opcionesFiltro: OpcionesFiltro


class FiltrosTablero(BaseModel):
    model_config = ConfigDict(extra="forbid")

    canal: List[str] = Field(default_factory=list, description="Canales; vacío = todos")
    linea: List[str] = Field(default_factory=list, description="Líneas; vacío = todas")
    marca: List[str] = Field(default_factory=list, description="Marcas; vacío = todas")


class TableroQueryRequest(BaseModel):
    periodo: Optional[int] = Field(None, description="Período AAAAMM; sin él se usa el de cierre")
    filtros: FiltrosTablero = Field(default_factory=FiltrosTablero)
```

`extra="forbid"` en los filtros hace que una dimensión desconocida responda 400 en vez de ignorarse en silencio.

## Paso 4 — Servicio (`service.py`)

```python
from typing import Any

import numpy as np
import pandas as pd
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from modules.[modulo].models import DimCanal, DimMarca, VentasFact
from modules.[modulo].schemas import FiltrosTablero, TableroQueryRequest

ID_VENTA = 1
N_HISTORICO = 4
VALORES = ["valor_real", "valor_ppto"]
MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
COLUMNAS_FILTRO = {"canal": DimCanal.nombre, "linea": DimMarca.linea, "marca": DimMarca.nombre}


def safe_pct(numerador: pd.Series, denominador: pd.Series) -> np.ndarray:
    n, d = numerador.to_numpy(dtype="float64"), denominador.to_numpy(dtype="float64")
    return np.divide(n, d, out=np.zeros_like(n), where=d != 0) * 100


def safe_crecimiento(actual: pd.Series, base: pd.Series) -> np.ndarray:
    a, b = actual.to_numpy(dtype="float64"), base.to_numpy(dtype="float64")
    return (np.divide(a, b, out=np.ones_like(a), where=b != 0) - 1) * 100


def periodo_comparacion(periodo: int) -> int:
    return periodo - 100


def periodos_hasta(cierre: int, n: int) -> list[int]:
    fin = (cierre // 100) * 12 + cierre % 100 - 1
    return [(t // 12) * 100 + t % 12 + 1 for t in range(fin - n + 1, fin + 1)]


def periodos_tablero(cierre: int) -> list[int]:
    return sorted({cierre, periodo_comparacion(cierre), *periodos_hasta(cierre, N_HISTORICO)})


def etiqueta(periodo: int) -> str:
    return f"{MESES[periodo % 100 - 1]} {str(periodo // 100)[2:]}"


def con_ratios(nivel: pd.DataFrame) -> pd.DataFrame:
    return nivel.assign(
        cumplPct=safe_pct(nivel["real"], nivel["presupuesto"]),
        crecimientoPct=safe_crecimiento(nivel["real"], nivel["realComparacion"]),
    )


def metricas_mes(fila: Any) -> dict[str, float]:
    return {
        "real": round(float(fila.real), 2),
        "presupuesto": round(float(fila.presupuesto), 2),
        "cumplPct": round(float(fila.cumplPct), 1),
        "crecimientoPct": round(float(fila.crecimientoPct), 1),
    }


def armar_tablero(sumas: pd.DataFrame, cierre: int, opciones: dict[str, list[str]]) -> dict[str, Any]:
    comparacion = periodo_comparacion(cierre)
    historico = periodos_hasta(cierre, N_HISTORICO)

    tabla = (
        sumas.set_index(["linea", "marca", "periodo"])[VALORES]
        .unstack("periodo", fill_value=0.0)
        .reindex(columns=pd.MultiIndex.from_product([VALORES, periodos_tablero(cierre)]), fill_value=0.0)
    )
    real, ppto = tabla["valor_real"], tabla["valor_ppto"]
    marcas = pd.DataFrame({"real": real[cierre], "presupuesto": ppto[cierre], "realComparacion": real[comparacion]})

    lineas = con_ratios(marcas.groupby(level="linea", observed=True).sum())
    total = con_ratios(marcas.sum().to_frame().T)
    marcas = con_ratios(marcas)

    marcas_por_linea: dict[str, list[dict[str, Any]]] = {}
    for (linea, marca), fila, serie in zip(marcas.index, marcas.itertuples(index=False), real[historico].to_numpy()):
        marcas_por_linea.setdefault(linea, []).append({
            "id": marca,
            "nombre": marca,
            "mes": metricas_mes(fila),
            "historico": [{"label": etiqueta(p), "valor": round(float(v), 2)} for p, v in zip(historico, serie)],
        })

    return {
        "lineas": [
            {"id": linea, "nombre": linea, "mes": metricas_mes(fila), "marcas": marcas_por_linea[linea]}
            for linea, fila in zip(lineas.index, lineas.itertuples(index=False))
        ],
        "totales": {"mes": metricas_mes(next(total.itertuples(index=False)))},
        "fechaCierre": cierre,
        "opcionesFiltro": {"canales": opciones["canal"], "lineas": opciones["linea"], "marcas": opciones["marca"]},
    }


def sumar_marcas(db: Session, filtros: FiltrosTablero, periodos: list[int]) -> pd.DataFrame:
    consulta = (
        select(
            DimMarca.linea.label("linea"),
            DimMarca.nombre.label("marca"),
            VentasFact.periodo.label("periodo"),
            func.sum(VentasFact.valor_real).label("valor_real"),
            func.sum(VentasFact.valor_ppto).label("valor_ppto"),
        )
        .join(DimMarca, DimMarca.id == VentasFact.id_marca)
        .join(DimCanal, DimCanal.id == VentasFact.id_canal)
        .where(VentasFact.id_metrica == ID_VENTA, VentasFact.periodo.in_(periodos))
        .group_by(DimMarca.linea, DimMarca.nombre, VentasFact.periodo)
    )
    for dimension, valores in filtros.model_dump().items():
        if valores:
            consulta = consulta.where(COLUMNAS_FILTRO[dimension].in_(valores))
    return pd.read_sql(consulta, db.connection(), dtype={"periodo": "int32", "valor_real": "float64", "valor_ppto": "float64"})


def opciones_filtro(db: Session) -> dict[str, list[str]]:
    return {d: list(db.scalars(select(c).distinct().order_by(c))) for d, c in COLUMNAS_FILTRO.items()}


def calcular_tablero(db: Session, query: TableroQueryRequest) -> dict[str, Any]:
    cierre = query.periodo or db.scalar(select(func.max(VentasFact.periodo)).where(VentasFact.id_metrica == ID_VENTA))
    return armar_tablero(sumar_marcas(db, query.filtros, periodos_tablero(cierre)), cierre, opciones_filtro(db))
```

- **`sumar_marcas` es la única consulta de hechos del tablero.** Un `GROUP BY` trae todos los períodos que se necesitan (cierre, comparación e
  histórico). Los filtros son `IN` con parámetros: nunca se arma SQL concatenando valores del request.
- **`armar_tablero` no sabe de dónde vienen las sumas.** Recibe una fila por línea, marca y período. En FASE OPT las sumas salen del L1 en RAM
  (skill `opt-calculos-eficientes-ram`) y esta función no cambia: el resultado es el mismo en las dos fases.
- **Bottom-up.** Solo el nivel más bajo viene de la base; la línea y el total suman las columnas aditivas del nivel inferior y recalculan sus
  ratios (sección 2 de las reglas). Para otro nivel (terapia), se agrega al `GROUP BY` y al `set_index`, y se agrupa por él con `groupby(level=...)`.
- **El cierre es el último período con venta real**, no el máximo de la tabla: el presupuesto suele cargarse hasta diciembre.
- **Redondeo solo al final.** Los montos se redondean a 2 decimales y los porcentajes a 1 en la respuesta; los intermedios se agregan sin redondear.
- **Una marca sin venta en el cierre pero con histórico** aparece con el mes en 0 y su serie: el usuario ve que dejó de vender.
- `periodo_comparacion` resta un año (`M-12`). Si el contrato define otra comparación, se reemplaza esa función y nada más.

**YTD.** Se agregan a `periodos_tablero` los períodos de enero al cierre y se suman sobre la tabla pivotada:

```python
def periodos_ytd(cierre: int) -> list[int]:
    return list(range(cierre // 100 * 100 + 1, cierre + 1))

real_ytd = real[periodos_ytd(cierre)].sum(axis=1)
```

**Ratios no aditivos (SOM, SOP).** La consulta suma numerador y denominador como columnas de `VALORES`, y el ratio se calcula con `safe_pct` en
cada nivel, igual que `cumplPct`.

## Paso 5 — Router (`router.py`)

```python
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from auth.jwt_bearer import get_current_user
from core.database import get_db
from core.response import ApiResponse
from modules.[modulo].schemas import TableroQueryRequest, TableroResponse
from modules.[modulo].service import calcular_tablero

router = APIRouter(prefix="/[Modulo]", tags=["[Modulo]"])


@router.post("/tablero", response_model=ApiResponse[TableroResponse])
def obtener_tablero(
    query: TableroQueryRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return ApiResponse.ok(data=calcular_tablero(db, query))
```

Registro en `main.py`: `app.include_router([modulo]_router, prefix="/api")`.

- `def`, no `async def`: la consulta y el cálculo son bloqueantes y FastAPI los corre en su pool de hilos.
- Sin `try/except`: el manejador global de `main.py` registra el error y responde `ApiResponse` con 500. Nunca se devuelve el texto de la
  excepción al cliente.

## Paso 6 — Frontend

- El servicio del módulo deja de pedir filas crudas a `parquetUploadService` y llama a `POST /tablero` con su repositorio; el archivo
  de cálculos del navegador se borra. La página, el hook y las gráficas no cambian.
- Un prototipo de Branch B: `USE_MOCK = false` en el servicio (`viz-mock-frontend/BRANCH-B.md`, paso 3). El body ya es `{ filtros }`.
- El hook con guarda de carreras, debounce y doble estado de carga está en `opt-frontend-dashboard-ligero`.

## Paso 7 — Validar la migración

- [ ] Con los mismos datos sintéticos en la base de pruebas (`scripts/entorno_demo.py`), los totales del backend coinciden con los del MOCK dentro de
      la tolerancia de los `CV` de muestra. Si el MOCK redondeaba cada celda antes de sumar, la diferencia esperada es la de ese
      redondeo acumulado y se anota en `notas.md` del informe de pruebas; cualquier otra diferencia es un error.
- [ ] Cada campo del tipo TypeScript raíz existe en `TableroResponse` con el mismo nombre.
- [ ] Filtros: OR entre valores de una dimensión, AND entre dimensiones, lista vacía = sin filtrar; una dimensión desconocida responde 400.
- [ ] Una combinación de filtros sin datos responde 200 con `lineas` vacío y totales en 0.
- [ ] Los históricos tienen exactamente N meses, en orden ascendente, con 0 donde no hay dato.
- [ ] Tiempo de respuesta medido con el volumen real; por encima de 500 ms → FASE OPT.
- [ ] Cada `CV` de muestra del `MOD` pasa en pytest sobre `armar_tablero` (`test_cv_NN_MM_…`); los de Vitest se borran con los cálculos
      del navegador, porque la prueba ahora vive en el backend. Los de conciliación corren como integración
      contra el reporte de referencia (skill `test-unit-backend-fastapi`).
- [ ] Pruebas de la consulta contra SQL Server (skill `test-unit-backend-fastapi`).
- [ ] No quedan dos fuentes de datos: se borran los cálculos del navegador (y `mockData.ts` con el flag `USE_MOCK`, si hubo prototipo).
