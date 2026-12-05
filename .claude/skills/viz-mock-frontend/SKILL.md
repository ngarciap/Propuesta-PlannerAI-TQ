---
name: viz-mock-frontend
description: "Skill para ARQ/Frontend que inicia la FASE MOCK de una visualización BI: el backend FastAPI guarda una base plana en Parquet (la real del usuario, solo en local, o la sintética de scripts/datos_demo.py) y el frontend React recibe filas crudas y calcula en el navegador. Incluye tableros de matriz (estados de resultados) y procesos de cargue en el MOCK. Branch B (mockData.ts) queda para un prototipo visual rápido. Usar cuando: inicio de cualquier dashboard, tablero, reporte BI, KPIs o visualización nueva."
---

# FASE MOCK — Módulo de Visualización BI

Este skill guía la **FASE MOCK** del desarrollo de visualizaciones BI. El objetivo es montar todas las visualizaciones rápidamente para **validar UX con el negocio y levantar las reglas de cálculo** que necesitará el backend en FASE DESA.

> [!IMPORTANT]
> **Principio de FASE MOCK:** Los cálculos y agregaciones se hacen en el **browser (React + TypeScript)**. El backend de esta fase solo actúa como almacén de datos crudos (Parquet en servidor Linux). La lógica de cálculo se mueve al backend FastAPI en FASE DESA, junto con la lectura desde SQL Server Azure.

> [!NOTE]
> **Principio clave de servicio:** El servicio de datos (`service.ts`) es la única frontera entre MOCK y real. Los componentes React nunca cambian al conectar el backend.

## Especificación

**Parte de** los `PAN` y el `MOD` en estado `mock` (skill `especificacion-funcional`), con la Viabilidad completa: objetivo, usuarios,
origen y volumen. Las secciones del `PAN` son las partes de la pantalla que se construyen.

**Al cerrar**, con el usuario frente al MOCK, se completa la fase de Análisis en la especificación:
- cada sección con **Qué ve**, **Qué puede hacer** y **Filtros**, con su valor predeterminado;
- en procesos, **Escribe** y **Si falla**;
- las `RN` que salieron de la validación;
- los `CA`.

El contenedor de cada sección lleva su `data-testid`, que se anota como `**Captura:**` en el `PAN`. Las fórmulas y los `CV` los fija
después `viz-revision-calculos`.

---

## 🔀 Punto de decisión: de dónde sale la base plana

El MOCK de un tablero siempre lee filas crudas del backend (Branch A) y calcula en el navegador. Lo que cambia es la base plana:

| Situación | Base plana |
|-----------|------------|
| El usuario tiene un Excel/CSV con datos reales | La real, cargada solo en el entorno local para validar con él. Las pruebas usan la sintética |
| No hay datos reales todavía | La sintética de `scripts/datos_demo.py` |
| Solo se quiere mostrar una disposición hoy, sin cálculos | Prototipo de Branch B ([BRANCH-B.md](BRANCH-B.md)); pasa a filas crudas antes de validar cálculos |

`scripts/datos_demo.py` se reescribe siempre, haya o no base real: su `generar` produce la base plana sintética con las columnas,
jerarquías y rangos del `MOD`, y con la estructura del reporte de referencia (`**Cómo se hace hoy:**`). De ella salen las pruebas, el
E2E, las capturas y los videos, y en DESA se vuelve las tablas de la base de pruebas (`AGENTS.md`, «Datos de demostración»), así que
las cifras del MOCK y de DESA coinciden. Para usarla en el MOCK: `python scripts/datos_demo.py` y el API en `BACK_MOCK`.

> [!WARNING]
> La base plana real no se versiona y nunca alimenta pruebas, E2E, capturas ni videos.

---

## Tableros de matriz

Un estado de resultados o cualquier reporte de renglones con fórmulas, por bloques (escenario y período), con filas plegables:

- **La estructura es un catálogo**, no datos: los renglones con su nivel, tipo (detalle, agrupador, resultado, indicador) y la
  fórmula de los que se calculan, tal cual el reporte de referencia. En el MOCK vive en el módulo (`estructura.ts`); en DESA pasa a una
  dimensión sembrada por la revisión de Alembic.
- **La base plana trae solo los renglones de detalle**, con sus dimensiones, escenario, período y moneda. Agrupadores y resultados se
  calculan recorriendo el árbol, con las reglas de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).
- **Cada bloque** (escenario y año) es un grupo de columnas con su propia apertura (año, trimestre, mes); la columna de renglones queda
  fija al desplazar.
- **Los `IND`** son las columnas que se calculan (Var %, % sobre la venta) y los renglones que el negocio concilia
  (`especificacion-funcional`, «Tableros de matriz»).

## Procesos en el MOCK

Un `PAN` de tipo proceso (cargue, parametrización) se muestra en el MOCK sin escribir en ninguna base: valida el archivo en el
navegador con las `RN` y el **Si falla** del `PAN`, muestra el resultado (aceptado, o cada rechazo con su texto) y un historial en
memoria. Con eso el negocio valida los pasos y los mensajes. Lo que escribe, el historial real y las validaciones del servidor se
construyen en DESA con `implementacion-microservicio` y `migraciones-alembic`. Los archivos sintéticos de prueba (uno válido y uno por
cada rechazo) van desde ya en `<Proyecto>.WEB/tests/e2e/datos/`.

---

## 🅰️ Branch A — Base plana y filas crudas

### Qué hace este branch

1. La base plana llega al Parquet: la sintética con `python scripts/datos_demo.py`, o la real que el usuario carga desde el frontend.
2. El backend (FastAPI + Python) la convierte a **Parquet** con `pandas` + `pyarrow` y la guarda en `{BE_PARQUET_DIR}/data/base_plana.parquet`.
3. El backend expone un endpoint que devuelve las filas crudas como JSON.
4. El frontend React recibe las filas crudas y realiza **todas las agregaciones y cálculos en el browser**.
5. Se construyen todas las visualizaciones y se validan con el usuario.

### Backend: Endpoints de FASE MOCK (FastAPI + Python)

**Dependencias** — ya incluidas en `requirements.in` de la plantilla: `python-multipart`, `pandas`, `pyarrow` y `openpyxl`.

El módulo ya existe en la plantilla; no se recrea:

| Archivo | Contenido |
|---|---|
| `modules/parquet_upload/router.py` | `POST /api/ParquetUpload/cargar-base` (Excel .xlsx o CSV; exige el rol Administrador) y `GET /api/ParquetUpload/datos-crudos` (cualquier rol con sesión) |
| `modules/parquet_upload/service.py` | Conversión a Parquet con pandas + pyarrow y lectura de filas sin NaN ni NaT |
| `src/modules/parquet_upload/services/ParquetUploadService.ts` | `uploadFlatFile(file)` y `getRawData()` sobre `BaseRepository` |

El archivo queda en `{BE_PARQUET_DIR}/data/base_plana.parquet`: un solo archivo, ruta fija.

> [!IMPORTANT]
> **Nota de adaptación — este módulo es un punto de partida, no una solución definitiva.**
>
> La plantilla implementa el patrón más simple posible: **un solo archivo, ruta fija**.
> Según las necesidades del proyecto, puede que necesites adaptar `service.py`:
>
> | Escenario | Adaptación en `service.py` |
> |-----------|---------------------------|
> | Un solo archivo por módulo | Restaurar `{modulo}` como subdirectorio: `os.path.join(parquet_dir, modulo, "base_plana.parquet")` |
> | Múltiples archivos de entrada | Usar el nombre del archivo original como nombre del `.parquet` |
> | Versionado por fecha | `base_plana_{date}.parquet` |
> | Varios módulos independientes | Un subdirectorio por módulo, pasado como parámetro de ruta |
>
> Lo importante es **arrancar con la plantilla** y ajustar solo cuando el proyecto lo requiera.

### Frontend: Servicio de Carga y Lectura (React + TypeScript)

El servicio del módulo es la frontera con el backend: pide las filas crudas una vez, las guarda y, en cada `getTablero(filtros)`,
calcula con `calcularTablero` (en `calculos.ts`) la respuesta con la forma del contrato. La página usa el hook `use[Modulo]` de
`opt-frontend-dashboard-ligero` desde ahora, y en DESA solo cambia este servicio.

```typescript
// src/modules/[modulo]/services/[Modulo]Service.ts
import { parquetUploadService } from '../../parquet_upload/services/ParquetUploadService';
import { calcularTablero } from './calculos';
import type { FiltrosTablero, TableroResponse } from '../types/[modulo].types';

let filas: Promise<Record<string, unknown>[]> | null = null;

export async function getTablero(filtros: FiltrosTablero): Promise<TableroResponse> {
    filas ??= parquetUploadService.getRawData().then((r) => r.filas);
    return calcularTablero(await filas, filtros);
}
```

La base real se carga con `parquetUploadService.uploadFlatFile(archivo)` desde una pantalla de carga del MOCK; la sintética, con
`python scripts/datos_demo.py`.

> [!WARNING]
> El frontend recibe filas crudas y **calcula agregaciones en el browser**. Esto es intencional y temporal para FASE MOCK. En FASE DESA estos cálculos migran al backend FastAPI que lee desde SQL Server Azure. **No llevar los cálculos del browser a producción.**

### Checklist Branch A

- [ ] `python-multipart`, `pandas`, `pyarrow`, `openpyxl` en `requirements.in` (ya incluidos en la plantilla)
- [ ] `BE_PARQUET_DIR` configurado en `.env.local` (`./data/parquet` en Windows, `/data/parquet` en Linux con permisos 755)
- [ ] `POST /api/ParquetUpload/cargar-base` acepta Excel (.xlsx) y CSV sin errores
- [ ] `GET /api/ParquetUpload/datos-crudos` retorna filas JSON sin NaN ni NaT
- [ ] Archivo queda en `{BE_PARQUET_DIR}/data/base_plana.parquet` — verificar con el servidor
- [ ] `scripts/datos_demo.py` genera la base sintética con las columnas, jerarquías y estructura del `MOD`
- [ ] El servicio del módulo calcula sobre filas crudas y devuelve la forma del contrato; la página usa `use[Modulo]`
- [ ] Visualizaciones implementadas con `ReactECharts` (librería estándar del proyecto) — ver skill `viz-echarts`
- [ ] Visualizaciones coherentes con la base que se mostró (la sintética o la real del usuario)

---

## 🅱️ Branch B — Prototipo con `mockData.ts`

> Solo para mostrar una disposición el mismo día, antes de tener el generador sintético. No lleva pruebas ni `CV`, y no pasa a
> `viz-revision-calculos`: antes de validar cálculos con el negocio, el módulo lee filas crudas de `datos_demo.py` (Branch A).

Consulta [BRANCH-B.md](BRANCH-B.md) para el workflow: tipos TS, `mockData.ts`, servicio con `USE_MOCK`, hook, componentes y página.
