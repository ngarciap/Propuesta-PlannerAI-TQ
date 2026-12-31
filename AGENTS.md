# Plantilla Visualización BI — Agent Instructions 

Plantilla full-stack para dashboards de visualización BI en nube con IA.  
Backend: FastAPI (Python) · Frontend: React 19 + TypeScript · Data source: Excel/SQL Server

> **Para el agente**: Antes de cualquier tarea, revisa la sección [Skill Workflows](#skill-workflows) para identificar la secuencia de skills correcta. Todas las skills están en `.claude/skills/`.

## Architecture

`<Proyecto>` es el nombre del proyecto: el pipeline que crea el repositorio renombra las carpetas `.API` y `.WEB` de la plantilla. Los scripts y la configuración encuentran las carpetas por su sufijo (`*.API`, `*.WEB`); nunca escribas su
nombre completo en el código.

```
/
├── <Proyecto>.API/                      # FastAPI backend
│   ├── main.py                          # Entry point — registrar routers aquí
│   ├── auth/                            # JWT/OIDC — no reimplementar
│   ├── core/                            # Config, DB, ApiResponse schemas
│   ├── common/                          # Base · AuditableBase · FechaHora
│   ├── database/migrations/             # Alembic — revisiones del esquema
│   ├── modules/<feature>/               # router.py · service.py · schemas.py · models.py
│   └── Documentacion.md                # ← Referencia completa de arquitectura backend
├── <Proyecto>.WEB/                      # React frontend
│   ├── src/modules/<feature>/           # pages/ · services/ · types/
│   ├── src/components/                  # Layout/ · Common/ (reusar, no duplicar)
│   ├── src/core/                        # BaseRepository · BaseService — extender siempre
│   └── Documentacion.md                # ← Referencia completa de arquitectura frontend
├── especificaciones/                    # Especificación funcional: MOD, PAN, reglas e integraciones
├── insumos/                             # Excel XLSB/XLSX — READ ONLY, nunca modificar (se crea si el proyecto los tiene)
├── Recursos/Documentacion/Producto/     # PRODUCT.md y PRODUCT.html (skill documentacion-producto)
├── Recursos/Videos/guiones/             # Guiones de los videos de entrenamiento (skill generacion-video-explicativo)
├── scripts/                             # validar_especificaciones.py · informe_pruebas.py · datos_demo.py · entorno_demo.py · workitems_ado.py
├── CI/                                  # Azure DevOps pipelines
└── .claude/skills/                      # Skills de automatización con IA
```

## Key Documentation

- Backend: `<Proyecto>.API/Documentacion.md`
- Frontend: `<Proyecto>.WEB/Documentacion.md`
- PR template: [.azuredevops/pull_request_template.md](.azuredevops/pull_request_template.md)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | FastAPI ≥0.115, SQLAlchemy 2.0+, pyodbc (SQL Server), Pydantic 2.0+ |
| Frontend | React 19, TypeScript 5, Vite 7, Tailwind CSS v4, React Router 7, Material Symbols (`<Icon>`) |
| Auth | IdentityServer OIDC / JWT RS256 (JWKS) |
| Testing | pytest (backend), Vitest + React Testing Library (frontend), Playwright (E2E) |
| CI/CD | Azure DevOps (YAML en `CI/`) |

## Common Commands

Los comandos de Python suponen activado el `.venv` del API: `source <Proyecto>.API/.venv/bin/activate` en Linux,
`<Proyecto>.API\.venv\Scripts\activate` en Windows.

```bash
# Backend
cd <Proyecto>.API
pip install -r requirements-dev.txt
uvicorn main:app --port 8001 --reload
pytest                  # unitarias; pytest -m integracion contra una base SQL Server desechable
pytest tests/modules/x  # mientras se desarrolla: solo lo que se toca

# Frontend
cd <Proyecto>.WEB
npm install
npm run dev       # Vite dev server (4200, proxy /api → 8001)
npm run build     # producción
npm test          # unitarias con Vitest (suite completa)
npm run test:watch  # mientras se desarrolla: carga jsdom una vez y repite solo lo afectado
npm run test:e2e  # E2E con Playwright

# Especificación → especificaciones/especificaciones.json (no se versiona)
python scripts/validar_especificaciones.py [--base main]
cd scripts && python -m pytest   # pruebas de los scripts de esta carpeta

# Work Items de ADO desde la especificación → temp/workitems-ado/ (skill workitems-ado; opcional según ado.modo)
python scripts/workitems_ado.py [--actuales temp/workitems-ado/actuales.json]

# Datos sintéticos de demostración → SQL Server local del desarrollador (reemplaza los que haya)
python scripts/datos_demo.py
# Base de pruebas SQL Server <BE_DB_NAME>_pruebas, creada y migrada (imprime su nombre)
python scripts/entorno_demo.py --base

# Informe de pruebas del cambio → informes/<cambio>/informe.html (se versiona)
python scripts/informe_pruebas.py [--integracion] [--e2e]
```

## Conventions

- **Especificación**: lo que el usuario ve y hace vive en `especificaciones/` (skill `especificacion-funcional`) y cambia en el mismo PR que el código. Los IDs nunca se renumeran ni se borran: se retiran. Las pruebas citan su `CA` o `CV` en el nombre.
- **ADO**: opcional por proyecto (`especificaciones/README.md → ado.modo`). Si está activo, `workitems-ado` lleva cada `MOD` y `PAN` a un Feature y cada sección e `IND` a una User Story, y escribe los IDs en la especificación. Solo escribe en ADO con autorización explícita de cada diff; nunca borra, cierra ni cambia estados.
- **Módulos**: estructura fija `router.py / service.py / schemas.py / models.py` (backend) y `pages/ / services/ / types/` (frontend). No desviar.
- **Auth**: centralizado en `auth/` (API) y `src/auth/` (WEB) — nunca reimplementar.
- **Frontend base**: extender siempre `BaseRepository` y `BaseService` de `src/core/`.
- **Datos**: `insumos/` son archivos de entrada, READ-ONLY absoluto.
- **Datos de demostración**: pruebas, E2E, `CV` de muestra, capturas y videos usan solo datos sintéticos con semilla fija. Nunca la base plana real, `insumos/` ni una copia de la base de Dev. Los datos reales no se versionan: `validar_especificaciones.py` lo revisa.
  - `scripts/datos_demo.py` es el único generador, y cada proyecto lo reescribe con las columnas y jerarquías de su `MOD`. Con `MODELO = "parquet"` (FASE MOCK), `generar()` arma la base plana de `BACK_MOCK`. Desde DESA, `MODELO = "sql"`: `TABLAS` lista las tablas que siembra, en orden de carga; `filas(semilla)` entrega `(tabla, DataFrame)`, por partes si son muchas; y `reiniciar(conexion)`, si hay procesos que escriben, deshace lo que escribieron sin volver a sembrar. En este proyecto (`MODELO = "sql"`) no hay `TABLAS`: los datos entran por `modules/cargue`, que asigna los identificadores, y `reiniciar` los repone en cada corrida.
  - `scripts/entorno_demo.py` no se edita: deja los datos donde los lee el API y le da su entorno. En `sql` crea la base de pruebas `<BE_DB_NAME>_pruebas` en el servidor del `.env.local`, la migra y la siembra una vez (después la reutiliza y llama a `reiniciar`; `--resembrar` la carga de nuevo). En `parquet`, si `datos_demo.py` define `reiniciar` y hay una base configurada, también prepara esa base de pruebas, llama a `reiniciar` y se la da al API, para los procesos que escriben en SQL Server desde el MOCK (`docs/adr/0002`). La usan el E2E, `app-por-rol.mjs`, `informe_pruebas.py --integracion` y `pytest -m integracion`; nunca DESA.
  - Los archivos de entrada sintéticos de un proceso (el CSV o Excel que se carga) van en `<Proyecto>.WEB/tests/e2e/datos/` y se cargan por el flujo real.
- **Roles**: los mismos nombres en `src/auth/roles.ts` y `auth/roles.py`. Una pantalla restringida lleva sus roles en la ruta (`RequireRol`), en el menú (`roles`) y en sus endpoints (`exige_rol`). Con la autenticación desactivada, `VITE_AUTH_DISABLED_ROLES` y `BE_AUTH_DISABLED_ROLES` simulan un rol.
- **Secretos**: siempre desde `.env`, nunca hardcodeados.
- **Auditoría de seguridad**: un PR a `pruebas` o a `main` exige la auditoría del skill de la organización `tq-ciber-audit-projectia` sin hallazgos CRÍTICOS ni ALTOS, con el reporte adjunto. No se copia al repositorio; `validacion-codigo` la verifica.
- **Esquema de base de datos**: solo cambia con revisiones de Alembic en `database/migrations/versions/`, que la API aplica al arrancar. Nunca `create_all()`. Todo cambio de tabla, columna, índice o datos iniciales sigue el skill `migraciones-alembic`.
- **API responses**: usar `ApiResponse` de `core/response.py` — `{success, data, message, errors}`.
- **Diseño**: tokens CSS de Tailwind v4, componentes de `src/components/Common/`, nunca CSS inline.
- **data-testid**: obligatorio en todos los elementos interactivos del frontend.
- **Datos de mercados**: viven en SQL Server y la API los calcula en memoria (`docs/adr/0010`). No hay Parquet: donde un skill de la plantilla lo mencione, este proyecto usa `modules/cargue`.
- **Servidor Linux**: usar `os.path.join()` y `os.makedirs()` en Python — nunca rutas hardcodeadas con `\` ni `C:\`.
- **Stack tecnológico**: Frontend → React 19 + TypeScript + Tailwind CSS v4; Backend → Python + FastAPI + SQLAlchemy 2.0+ + Pydantic 2.0+. No usar tecnologías fuera de este stack.

## Comentarios en el código

El código nuevo o modificado lleva pocos o ningún comentario. Merece comentario lo que el código no puede decir por sí mismo: una rareza del motor de base de datos,
un invariante que no se ve en la firma, por qué se descartó la alternativa obvia. No lo merece narrar el arreglo ("era la causa del bug X", "decisión del usuario"),
repetir la firma en un docstring ni titular una sección con el nombre de la función que le sigue. Al modificar código, los comentarios de la zona tocada se eliminan o
se reescriben con este criterio.

**Las migraciones son la excepción**: documentan una decisión de esquema irreversible y su docstring sí paga. También lo son las
marcas `IND-NN` y `@backend-calculated` de los tipos del contrato (`viz-revision-calculos`): son la trazabilidad que lee
`viz-backend-query`. Las `RN` y los `CA` no se citan en comentarios: se citan en el nombre de la prueba que los verifica.

Con Claude Code, el hook `.claude/hooks/comentarios.py` aplica esta regla en cada edición: devuelve los comentarios y docstrings agregados para que se justifiquen o se borren.

---

## Skill Workflows

**REGLA**: Antes de implementar cualquier funcionalidad, identifica el escenario y sigue el workflow correspondiente. Lee el `SKILL.md` antes de ejecutar cada skill.

**Paradas**: cuando un skill dice que te detengas (presentar un inventario para aprobación, preguntas de negocio, un diff antes de
escribir en ADO), te detienes aunque el pedido diga «hazlo todo» o no haya nadie que responda en ese momento: terminas el turno con lo
que ibas a presentar y esperas la respuesta. Nunca la supones.

**Todo escenario empieza por `especificacion-funcional`**: el `PAN` de la pantalla o proceso (y su `MOD`) con la Viabilidad completa,
antes de escribir código. Las pruebas, el informe y la validación la usan después.

### Escenario 1 — CRUD / Microservicio nuevo

```
especificacion-funcional → implementacion-microservicio → test-unit-backend-fastapi
                                                         → test-unit-frontend-react
                                                         → test-e2e-playwright
                                                         → informe-pruebas
                                                         → validacion-codigo
```

**Trigger**: "crear módulo", "nueva pantalla CRUD", "nueva entidad", "nuevo microservicio"

### Escenario 3 — Producto mixto (tableros + procesos que escriben)

Lo normal: para llegar a un tablero suele hacer falta cargar, parametrizar o calcular datos. Cada `PAN` sigue el flujo de su `tipo`:

```
especificacion-funcional            ← MOD, todos los PAN e INT (también las manuales) con la Viabilidad
         ↓
MOCK de pantallas y procesos        ← el PAN completa el Análisis con el usuario
         ↓
por cada PAN:
    tipo tablero        → Escenario 2 (viz-*, y opt-* si hace falta)
    tipo proceso        → implementacion-microservicio + migraciones-alembic
    tipo configuracion  → implementacion-microservicio + migraciones-alembic
         ↓
test-unit-backend-fastapi · test-unit-frontend-react · test-e2e-playwright
         ↓
informe-pruebas → validacion-codigo
```

- El `CONTRATO_BACKEND.md` de un proceso tiene un servicio por acción (`viz-revision-calculos`, sección 5).
- Las pantallas de proceso también tienen sus `Captura`, porque el Centro de Ayuda explica cómo hacer cada proceso, no solo cómo leer
  un tablero.

**Trigger**: "cargue", "parametrización", "configuración", "método de cálculo", "integración", junto a un tablero

### Escenario 2 — Dashboard / Visualización BI

El workflow de visualizaciones BI sigue **3 fases progresivas**. Cada fase tiene como prerequisito la anterior. Las reglas de cálculo, la partición
frontend/backend por fase y el contrato `POST /tablero` están en [reglas-calculo-bi](.claude/skills/reglas-calculo-bi/SKILL.md).

#### FASE MOCK — Construir visualizaciones con datos observables

**Objetivo:** Validar UX con el negocio y levantar reglas de cálculo. Cálculos en browser, backend solo almacena datos como Parquet.

```
  especificacion-funcional    ← PAN y MOD con la Viabilidad; pasan a estado mock
         ↓
  viz-mock-frontend           ← base plana en Parquet → filas crudas → cálculos en el navegador. La base es la sintética de
         ↓                      scripts/datos_demo.py (y la real del usuario, solo en local); al cerrar, el PAN completa el Análisis
  viz-echarts                 ← implementar gráficas con paleta corporativa (bar, line, pie, gauge…)
         ↓
  viz-revision-calculos       ← fórmulas y CV de muestra de cada IND, CONTRATO_BACKEND.md con el ER v1; PAN y MOD a desa
         ↓
  viz-documentacion-calculos  ← partición browser/backend y checklist técnico por IND
```

**Trigger FASE MOCK**: "crear dashboard", "visualización", "tablero", "reporte BI", "KPIs", "gráficas", "indicadores"

#### FASE DESA — Migrar cálculos al backend, leer SQL Server Azure

**Objetivo:** Los cálculos del browser pasan al backend FastAPI (Python). Datos desde SQL Server Azure.

**Prerequisito:** `PAN` y `MOD` en `desa`, `CONTRATO_BACKEND.md` aprobado y datos disponibles en SQL Server Azure (en desarrollo, los
sintéticos de la base de pruebas). Antes de migrar se toma el `CV` de regresión de cada `IND` sobre el MOCK: como DESA usa el mismo
generador sintético, las cifras deben coincidir.

```
  modelo-analitico              ← vuelve físico el ER v1 del contrato: Fact + Dim en SQL Server Azure, con migraciones-alembic
         ↓
  viz-backend-query             ← migra los cálculos del MOCK: SQL Server agrega con GROUP BY, pandas arma la respuesta
         ↓
  opt-frontend-dashboard-ligero ← frontend React: solo fetch + setState, sin cálculos en browser
         ↓
  informe-pruebas               ← ejecuta las pruebas y deja informes/<cambio>/informe.html
```

Con esto el `PAN` está en DESA. Los Entregables y `validacion-codigo` vienen cuando el cambio va a `main`.

**Trigger FASE DESA**: "implementar backend del tablero", "conectar SQL Server", "migrar cálculos al backend"

#### FASE OPT — Optimización para datasets masivos (1M+ filas en RAM del servidor Linux)

**Prerequisito:** FASE DESA estable (todos los cálculos ya en el backend) y el endpoint del tablero > 500 ms con el volumen real. Antes
de optimizar se toma el `CV` de regresión de cada `IND`.

```
  opt-backend-cache-l1l2         ← caché por worker: L1 DataFrame pandas + L2 por filtros, recarga por FECHA_CARGUE
         ↓
  opt-calculos-eficientes-ram    ← las sumas salen del L1 con pandas; la respuesta la arma el mismo armar_tablero de DESA
```

El frontend no cambia en FASE OPT: la respuesta es idéntica a la de DESA. Por eso, de los Entregables solo se regenera el informe de
producto (`documentacion-producto`), que describe la caché; el Centro de Ayuda queda igual.

**Trigger FASE OPT**: "lento", "performance", "1 millón de filas", "payload grande", "latencia alta", "optimizar"

### Entregables — último paso antes de `validacion-codigo` y del PR a `main`

En cualquier escenario, cuando el cambio va a `main` y trae un `PAN` que pasó a `desa` u `operativo` o cambió lo que ve el usuario. No
son parte de «pasar a DESA»:

```
centro-ayuda            ← public/Centro-Ayuda.html: manual por rol con capturas sobre datos sintéticos; lo abre el botón ? del Header
documentacion-producto  ← Recursos/Documentacion/Producto/PRODUCT.md y PRODUCT.html: arquitectura, roles y matriz de acceso,
                          integraciones, MER, matriz de APIs y guía de Soporte, derivados de la especificación y del código
generacion-video-explicativo ← videos MP4 narrados (general y por rol) grabados sobre datos sintéticos; guiones en
                          Recursos/Videos/guiones/, MP4 en temp/videos/salida/ para el Coordinador de Entrenamiento (no se versionan)
```

`centro-ayuda` y `generacion-video-explicativo` levantan la aplicación por rol con `<Proyecto>.WEB/scripts/app-por-rol.mjs`.

**Trigger**: "manual de usuario", "centro de ayuda", "actualizar la ayuda" (`centro-ayuda`); "informe de producto", "informe para soporte",
"documentar la aplicación", "matriz de APIs", "entregar a Operaciones" (`documentacion-producto`); "video explicativo", "video de
capacitación", "video por rol", "video del proceso" (`generacion-video-explicativo`)

---

## Skills Reference

| Skill | Propósito | Cuándo activar |
|-------|-----------|----------------|
| [`especificacion-funcional`](.claude/skills/especificacion-funcional/SKILL.md) | Especificación ligera en `especificaciones/`: `MOD` con `IND` y `CV`, `PAN` con `RN` y `CA`, `INT`; validador y `especificaciones.json` | Al iniciar cualquier pantalla o proceso, al cambiar una regla o indicador, y cuando el validador falla |
| [`workitems-ado`](.claude/skills/workitems-ado/SKILL.md) | Feature por `MOD` y `PAN`, User Story por sección e `IND` bajo el Epic; diff por MCP con autorización explícita o handoff en Markdown; IDs de vuelta en la especificación | Si `ado.modo` no es `ninguno`: al crear o cambiar un `PAN` o `MOD`, o cuando hay `ado: pendiente` |
| [`implementacion-microservicio`](.claude/skills/implementacion-microservicio/SKILL.md) | Del `PAN` de tipo proceso o configuración al módulo full-stack (backend + frontend) | Inicio de cualquier funcionalidad full-stack, CRUD, nueva entidad |
| [`modelo-analitico`](.claude/skills/modelo-analitico/SKILL.md) | Diseña Fact + Dim + jerarquías para BI | Fuente analítica o DWH |
| [`viz-echarts`](.claude/skills/viz-echarts/SKILL.md) | Componentes ECharts con paleta corporativa: bar, line, pie, gauge, heatmap — `Chart.tsx` base + factory de opciones | Cualquier gráfica o visualización en módulos frontend |
| [`viz-mock-frontend`](.claude/skills/viz-mock-frontend/SKILL.md) | **FASE MOCK**: base plana sintética (o la real, en local) → Parquet → filas crudas → cálculos en el navegador; tableros de matriz y procesos en el MOCK; Branch B solo como prototipo | Inicio de cualquier visualización BI |
| [`reglas-calculo-bi`](.claude/skills/reglas-calculo-bi/SKILL.md) | Reglas de cálculo (ratios, crecimientos, YTD), partición frontend/backend y contrato `POST /tablero` | Al definir, implementar o revisar cualquier KPI o ratio |
| [`viz-revision-calculos`](.claude/skills/viz-revision-calculos/SKILL.md) | Audita cálculos del MOCK contra los `IND`, fija fórmulas y `CV` de muestra, genera `CONTRATO_BACKEND.md` | Después de validar UX del MOCK |
| [`viz-documentacion-calculos`](.claude/skills/viz-documentacion-calculos/SKILL.md) | Partición frontend/backend y checklist técnico por `IND` (`VERIFICACION_CALCULOS.md`) | Antes de implementar backend |
| [`viz-backend-query`](.claude/skills/viz-backend-query/SKILL.md) | **FASE DESA**: inventario de los cálculos del MOCK y su migración al backend; SQL Server agrega, pandas arma la respuesta (`armar_tablero`) | `CONTRATO_BACKEND.md` validado y datos en SQL Server, o un tablero que aún calcula en el navegador |
| [`migraciones-alembic`](.claude/skills/migraciones-alembic/SKILL.md) | Revisión de Alembic para cambiar el esquema; la API la aplica al arrancar | Nueva tabla, columna, índice, restricción o datos iniciales |
| [`opt-backend-cache-l1l2`](.claude/skills/opt-backend-cache-l1l2/SKILL.md) | Caché por worker: L1 en DataFrame pandas, L2 por combinación de filtros, recarga al detectar un cargue en `FECHA_CARGUE` | Endpoint del tablero > 500 ms con 1M+ filas |
| [`opt-calculos-eficientes-ram`](.claude/skills/opt-calculos-eficientes-ram/SKILL.md) | Cálculo vectorizado del tablero con pandas sobre el L1 | Cálculo sobre el L1 > 500 ms |
| [`opt-frontend-dashboard-ligero`](.claude/skills/opt-frontend-dashboard-ligero/SKILL.md) | Hook `use[Modulo]` (agrupa cambios de filtro, descarta respuestas superadas, doble estado de carga), filtros y página del tablero | Página, hook o filtros de un tablero, desde FASE MOCK Branch B |
| [`test-unit-backend-fastapi`](.claude/skills/test-unit-backend-fastapi/SKILL.md) | pytest: schemas, routers con dependency_overrides, cálculos y services contra SQL Server | Después de implementar backend |
| [`test-unit-frontend-react`](.claude/skills/test-unit-frontend-react/SKILL.md) | Vitest + React Testing Library para páginas, componentes y hooks | Después de implementar frontend |
| [`test-e2e-playwright`](.claude/skills/test-e2e-playwright/SKILL.md) | Tests E2E desde los `PAN`: un archivo por pantalla, un test por `CA` visible | Validación de flujos completos |
| [`informe-pruebas`](.claude/skills/informe-pruebas/SKILL.md) | Ejecuta las pruebas a mano y genera el informe HTML del cambio (veredicto, cobertura ≥ 80 %, trazabilidad de cada `CA` y `CV`) | Al cerrar un cambio, antes del PR |
| [`validacion-codigo`](.claude/skills/validacion-codigo/SKILL.md) | Checklist ProdTQ backend + frontend antes de PR, con el gate de la auditoría de seguridad | Siempre antes de abrir PR |
| `tq-ciber-audit-projectia` (skill de la organización) | Auditoría de ciberseguridad: OWASP, Zero Trust, dependencias y seguridad de IA | Antes de un PR a `pruebas` o `main`; bloquea con CRÍTICOS o ALTOS |
| [`centro-ayuda`](.claude/skills/centro-ayuda/SKILL.md) | Manual de usuario por rol en `public/Centro-Ayuda.html`, derivado de `especificaciones.json`, con capturas sobre datos sintéticos y rol simulado | Antes del PR a `main`, cuando un `PAN` pasa a `desa` u `operativo` o cambia lo que ve el usuario |
| [`generacion-video-explicativo`](.claude/skills/generacion-video-explicativo/SKILL.md) | Videos de entrenamiento narrados (general, por rol y, bajo pedido, por proceso) grabados con Playwright sobre datos sintéticos y rol simulado, desde `especificaciones.json` | Antes de liberar a producción, cuando un `PAN` pasa a `desa`/`operativo` o cambia lo que ve el usuario |
| [`documentacion-producto`](.claude/skills/documentacion-producto/SKILL.md) | Informe de producto para Soporte y Operaciones (`PRODUCT.md` + `PRODUCT.html`), derivado de `especificaciones.json` y de la introspección del API: arquitectura, matriz de acceso con la verdad del servidor, MER y matriz de APIs | Antes del PR a `main` cuando un `PAN` pasa a `desa` u `operativo`, al entregar a Operaciones o cuando cambian roles, endpoints o tablas |

---

## BI Visualization — Artifacts per Stage

Cada stage del workflow de 3 fases genera artefactos concretos que alimentan el siguiente:

| Fase | Stage | Genera | Prerequisito del siguiente |
|------|-------|--------|---------------------------|
| **MOCK** | `especificacion-funcional` | `especificaciones/`: `PAN` y `MOD` con la Viabilidad | `PAN` y `MOD` en `mock` |
| **MOCK** | `viz-mock-frontend` | `scripts/datos_demo.py` con el `MOD`, tipos TS, servicio que calcula sobre filas crudas, componentes React | UX validada con el usuario |
| **MOCK** | `viz-revision-calculos` | `IND` con fórmula y `CV` de muestra, `CONTRATO_BACKEND.md` con el ER v1, tipos TS con `IND` y `@backend-calculated` | `PAN` y `MOD` en `desa`, validador sin errores |
| **MOCK** | `viz-documentacion-calculos` | `VERIFICACION_CALCULOS.md`: partición y checklist por `IND` | Partición acordada |
| **DESA** | `modelo-analitico` | Modelo Fact+Dim en SQL Server Azure, ER Mermaid | Tablas/vistas en SQL Server |
| **DESA** | `viz-backend-query` | `models.py`, `schemas.py`, `service.py`, `router.py`; `POST /tablero` con agregación en SQL Server | Backend funcional, cálculos server-side |
| **DESA** | `opt-frontend-dashboard-ligero` | `use[Modulo].ts`, `EstadoCarga.tsx`, `FiltroMultiple.tsx`, página | Dashboard React conectado y ligero |
| **OPT** | `opt-backend-cache-l1l2` | `common/cache_tablero.py`, cargador por tablero, carga en el ciclo de vida | Respuesta sub-segundo |
| **OPT** | `opt-calculos-eficientes-ram` | `calcular_tablero` sobre el L1 | 80–160 ms sobre 1M filas |
| **Entregables** | `centro-ayuda` | `public/Centro-Ayuda.html` | Verificador en verde y PR a `main` |
| **Entregables** | `documentacion-producto` | `Recursos/Documentacion/Producto/`: `PRODUCT.md`, `PRODUCT.html`, `contenido.json`, `ajustes.json` | Verificador en verde y PR a `main` |
| **Entregables** | `generacion-video-explicativo` | `Recursos/Videos/guiones/*.json` (se versionan) y `temp/videos/salida/*.mp4` (se comparten) | `verificar.py` en verde y fotogramas revisados |
