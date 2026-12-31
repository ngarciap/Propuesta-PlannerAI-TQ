# FastAPI-React-Template — Plantilla de Referencia Fullstack (FastAPI + React)

Plantilla oficial de desarrollo para el ecosistema de **Visualización**. Proporciona una base estandarizada, modular y guiada por pruebas para la creación de nuevos microservicios y módulos empresariales con autenticación JWT/OIDC, auditoría automática y soporte híbrido de persistencia (Base de Datos / Mock).

---

## 🚀 Stack Tecnológico

Las versiones exactas están en `<Proyecto>.API/requirements.txt` y `<Proyecto>.WEB/package.json`.

| Capa | Tecnología | Propósito |
| :--- | :--- | :--- |
| **Backend** | [FastAPI](https://fastapi.tiangolo.com/) | Framework Web de alto rendimiento para APIs REST |
| | [SQLAlchemy](https://www.sqlalchemy.org/) | ORM de persistencia con soporte para SQL Server |
| | [pyodbc](https://github.com/mkleehammer/pyodbc) | Driver nativo de conexión de base de datos |
| | [Pydantic](https://docs.pydantic.dev/) | Contratos de datos, tipado estricto y validaciones |
| **Frontend**| [React](https://react.dev/) | Librería principal de componentes interactivos |
| | [TypeScript](https://www.typescriptlang.org/) | Tipado seguro en desarrollo frontend |
| | [Vite](https://vite.dev/) | Empaquetador y servidor de desarrollo ultra-rápido |
| | [Tailwind CSS](https://tailwindcss.com/) | Estilos utilitarios modernos y sistema de diseño adaptativo |
| | [Material Symbols](https://fonts.google.com/icons) | Iconografía estándar de la interfaz de usuario |
| **Seguridad** | [IdentityServer TQ](https://identityserver4.readthedocs.io/) | Proveedor centralizado de identidad (OAuth2 / PKCE) |
| **Pruebas** | [Playwright](https://playwright.dev/) | Pruebas extremo a extremo simulando flujos reales de usuario |
| | [Vitest](https://vitest.dev/) / [RTL](https://testing-library.com/) | Páginas, componentes y hooks del frontend |
| | [pytest](https://docs.pytest.org/) | Schemas, routers, cálculos y services del backend |

---

## 📂 Estructura del Repositorio

```text
<repositorio>/
├── <Proyecto>.API/                   # API REST en Python (FastAPI) — ver su README.md y Documentacion.md
│   ├── main.py                       # Punto de entrada: routers, manejo de errores, migraciones al arrancar
│   ├── auth/                         # Validación de tokens JWT (JWKS)
│   ├── core/                         # Configuración, base de datos, ApiResponse
│   ├── common/                       # Base, AuditableBase, tipos SQL
│   ├── database/migrations/          # Revisiones de Alembic
│   ├── modules/<feature>/            # router.py · service.py · schemas.py · models.py
│   ├── tests/                        # pytest
│   └── requirements.in / .txt        # Dependencias (el .txt es generado, con versiones exactas)
├── <Proyecto>.WEB/                   # SPA en React 19 (Vite) — ver Documentacion.md
│   ├── src/auth/                     # OIDC, guards de acceso y roles
│   ├── src/components/               # Layout (Sidebar, Header) y componentes comunes
│   ├── src/core/                     # BaseRepository y BaseService
│   ├── src/modules/<feature>/        # pages/ · services/ · types/
│   ├── scripts/app-por-rol.mjs       # Levanta la app con un rol simulado y datos sintéticos (Centro de Ayuda y videos)
│   └── tests/e2e/                    # Playwright
├── especificaciones/                 # Especificación funcional: MOD, PAN, reglas e integraciones
├── scripts/validar_especificaciones.py  # Valida la especificación y genera especificaciones.json
├── scripts/datos_demo.py             # Generador de datos sintéticos del proyecto (los carga en SQL Server)
├── scripts/entorno_demo.py           # Deja esos datos para E2E, capturas y videos; crea la base de pruebas SQL Server
├── scripts/informe_pruebas.py        # Informe HTML de pruebas del cambio
├── scripts/workitems_ado.py          # Work Items de ADO desde la especificación (opcional)
├── informes/                         # Último informe de cada cambio
├── Recursos/Documentacion/Producto/  # Informe de producto para Soporte (PRODUCT.md y PRODUCT.html)
├── Recursos/Videos/guiones/          # Guiones de los videos de entrenamiento (los MP4 no se versionan)
└── .claude/skills/                   # Skills de desarrollo con IA (ver AGENTS.md)
```

> **Al crear un proyecto desde la plantilla**, el pipeline de creación renombra las carpetas de la plantilla a
> `<Proyecto>.API` y `<Proyecto>.WEB` y genera los pipelines de `CI/`. El código encuentra las carpetas por su sufijo, así que no hay
> rutas que corregir; queda a mano la identidad del producto ([Renombrar la aplicación](#renombrar-la-aplicación)).

---

## ⚡ Inicio Rápido en Desarrollo Local

Requisitos: **Python 3.12**, **Node.js 22 LTS** y, solo para `BACK_DB`, **ODBC Driver 18 for SQL Server**.

### Backend (FastAPI)

```bash
cd <Proyecto>.API
python -m venv .venv
.\.venv\Scripts\activate          # Windows; en Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
```

Los comandos de Python de `AGENTS.md` y de los skills suponen activado este `.venv`.

Crea `<Proyecto>.API/.env.local` (ignorado por git) con `BE_USE_MOCK=BACK_MOCK`, `BE_AUTH_DISABLED=true` y `BE_DOCS_PUBLICOS=true`:
la API arranca sin pedir token y con Swagger. Para planear hace falta SQL Server (abajo), con `BE_DB_NAME`, `BE_DB_USER` y `BE_DB_PASS`. Contra un SQL Server local con certificado autofirmado, agrega
`BE_DB_TRUST_CERT=true`: por defecto la conexión valida el certificado. Luego:

```bash
uvicorn main:app --port 8001 --reload
```

**SQL Server local.** `docker-compose.yml` levanta SQL Server 2022 en
`127.0.0.1:1433` con la contraseña `BE_DB_PASS` del `.env.local` del API. En Apple Silicon corre con Colima (`vz` + Rosetta):

```bash
colima start --vm-type vz --vz-rosetta --memory 4
docker compose --env-file <Proyecto>.API/.env.local up -d --wait
docker compose exec sqlserver bash -c '/opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "$MSSQL_SA_PASSWORD" -Q "CREATE DATABASE PlannerAI"'
```

La base `PlannerAI` debe coincidir con `BE_DB_NAME`. La API le aplica las migraciones al arrancar. Los datos sintéticos se cargan con
`python scripts/datos_demo.py`.

* Swagger: [http://localhost:8001/api/docs](http://localhost:8001/api/docs)
* Salud: [http://localhost:8001/health](http://localhost:8001/health)

### Frontend (React)

```bash
cd <Proyecto>.WEB
npm install
npm run dev
```

Sin configurar nada, el frontend llama a `/api` y el proxy de Vite lo envía al backend del puerto 8001, y el login va contra el
IdentityServer de desarrollo. Para entrar sin login, crea `<Proyecto>.WEB/.env.development.local` con `VITE_AUTH_DISABLED=true` (no `.env.local`: Vite
también lo carga al correr las pruebas y rompe las de `src/auth/`).

* Aplicación: [http://localhost:4200](http://localhost:4200)
* Diagnóstico: [http://localhost:4200/healthcheck](http://localhost:4200/healthcheck)

### Renombrar la aplicación

El pipeline de creación no cambia el contenido de los archivos. En el primer PR del proyecto, reemplaza la identidad de la plantilla
por la del producto:

1. `<Proyecto>.WEB/.env` → `VITE_APP_NOMBRE`. Es el título de la pestaña, también mientras la página carga, y el
   encabezado de las rutas que no están en el menú. Las páginas del menú se titulan `<Página> | <VITE_APP_NOMBRE>`.
2. `<Proyecto>.WEB/src/components/Layout/Sidebar.tsx` → las dos líneas del nombre junto al logo.
3. `<Proyecto>.API/main.py` → el `title` de la API (Swagger e informe de producto).
4. `<Proyecto>.WEB/package.json` → `name` (también en `package-lock.json`, que se regenera con `npm install`).
5. Roles → `NombreProyecto` en `ERPTQ.<NombreProyecto>.<Rol>` del Componente de Seguridad, a la vez en
   `<Proyecto>.WEB/src/auth/roles.ts` y `<Proyecto>.API/auth/roles.py`. Las pruebas los toman de ahí.

`validacion-codigo` revisa que no quede ninguno.

---

## 🛠️ Módulo de Referencia: HealthCheck

El módulo **HealthCheck** recorre el stack de punta a punta y sirve de modelo para un módulo nuevo:

* Backend `modules/healthcheck/`: `router.py` expone `GET /api/HealthCheck/ping` (público) y `GET /api/HealthCheck/pingauth` (con token);
  `service.py` responde `dbConnected=false` con `200` cuando no hay base de datos, en lugar de un error 500.
* Frontend `src/modules/healthcheck/`: tipos en `types/`, servicio sobre `BaseRepository` en `services/` y la página con sus estados
  (`idle`, `loading`, `success`, `error`) y `data-testid` en `pages/`.

---

## 📐 Cómo Agregar un Nuevo Módulo

Lo guía la skill `implementacion-microservicio` (CRUD) o el Escenario 2 de `AGENTS.md` (tableros BI). En resumen:

1. **Backend:** `modules/<feature>/` con `models.py`, `schemas.py`, `service.py` y `router.py`; la revisión de Alembic si hay tablas
   (skill `migraciones-alembic`); el router registrado en `main.py` con `prefix="/api"`.
2. **Frontend:** `src/modules/<feature>/` con `types/`, `services/` (sobre `BaseRepository`) y `pages/`; la ruta en `src/App.tsx` y el
   ítem del menú en `src/components/Layout/menuItems.tsx`.
3. **Pruebas e informe:** skills `test-unit-backend-fastapi`, `test-unit-frontend-react`, `test-e2e-playwright` e `informe-pruebas`.

---

## 🤖 Desarrollo con IA — Guía Rápida para el Desarrollador

Este repositorio incluye un sistema de IA compuesto por **Skills**, **Instrucciones automáticas** y **Agentes** que guían el desarrollo siguiendo los estándares del proyecto. No necesitas memorizar nada — el sistema te da contexto y código en el momento correcto.

---

### ¿Cómo funciona?

El sistema tiene **3 capas** que trabajan juntas:

| Capa | Dónde vive | Se activa... |
|------|-----------|-------------|
| **Instrucciones automáticas** | `.github/instructions/` | Sola, al abrir o editar un archivo que coincide con el patrón (ej: `tablero*.tsx`, `service.py`) |
| **Skills** | `.claude/skills/` | Cuando el agente detecta la intención por las palabras de tu mensaje |
| **Agentes especializados** | `.github/agents/` | Cuando tú los invocas explícitamente en el selector de modo del chat |

---

### Caso 1 — Quiero crear una nueva visualización / tablero / dashboard

**Forma recomendada (más confiable):**

1. En el chat de Copilot, selecciona el modo **`@crear-dashboard-bi`**
2. Escribe tu solicitud con contexto:

```
Quiero crear el tablero de faltantes por canal.
Tengo un archivo Excel con datos reales de los últimos 3 meses.
La jerarquía es: Canal → Línea → Marca.
Los indicadores principales son: unidades faltantes, % cobertura, valor COP.
```

El agente ejecuta automáticamente el workflow completo en secuencia:
**MOCK** → revisión de cálculos → documentación → **backend** → frontend conectado → validación.

**Forma alternativa (sin seleccionar agente):**

Escribe en el chat con palabras clave como `tablero`, `dashboard`, `visualización`, `MOCK`, `KPIs`:

```
Necesito crear un nuevo tablero de ventas por línea terapéutica con MOCK primero
```

El agente cargará el skill `viz-mock-frontend` y te guiará paso a paso.

---

### Caso 2 — Quiero crear un módulo CRUD (entidades, formularios, tablas)

Escribe directamente en el chat:

```
Quiero crear el módulo de gestión de productos. 
Campos: código, nombre, línea, estado (activo/inactivo).
```

El skill `implementacion-microservicio` se activa por la descripción de la tarea.

---

### Caso 3 — El dashboard está lento (datasets grandes)

Selecciona el modo **`@optimizar-dashboard`** o escribe:

```
El tablero de faltantes tarda más de 3 segundos en cargar. Tenemos 1 millón de filas.
```

---

### Fases de desarrollo de una visualización BI

Todo tablero o dashboard sigue estas 3 fases. **No saltar fases** — cada una produce artefactos que consume la siguiente:

```
FASE MOCK  →  FASE DESA  →  FASE OPT (solo si latencia > 500ms)
```

| Fase | Objetivo | Skill principal |
|------|----------|----------------|
| **MOCK** | Validar UX con el negocio usando datos reales (Excel→Parquet) o datos IA | `viz-mock-frontend` |
| *(transición)* | Auditar cálculos, generar contrato para el backend | `viz-revision-calculos` → `viz-documentacion-calculos` |
| **DESA** | Backend FastAPI leyendo SQL Server Azure, cálculos server-side | `viz-backend-query` + `opt-frontend-dashboard-ligero` |
| **OPT** | Caché L1/L2 y cálculo vectorizado con pandas, para 1M+ filas | `opt-backend-cache-l1l2` + `opt-calculos-eficientes-ram` |

> **Regla de oro:** No pasar de FASE MOCK a FASE DESA sin que el negocio haya validado las visualizaciones y aprobado el `CONTRATO_BACKEND.md`.

---

### Instrucciones automáticas (sin hacer nada)

Al editar estos archivos, el agente ya conoce las reglas del proyecto:

| Si editas... | Se aplican automáticamente las reglas de... |
|-------------|-------------------------------------------|
| `*tablero*.tsx`, `*dashboard*.ts`, `*faltante*.tsx`... | Workflow BI: no calcular en frontend; hook del tablero de `opt-frontend-dashboard-ligero` |
| `*service.py`, `*router.py` del backend | Usar `ApiResponse`, separar router/service, registrar en `main.py` |

---

### Referencia de Skills disponibles

| Skill | Cuándo usarlo |
|-------|--------------|
| `viz-mock-frontend` | Inicio de cualquier visualización nueva |
| `viz-revision-calculos` | MOCK validado → definir contrato del backend |
| `viz-documentacion-calculos` | Fichas de cálculo por campo antes del backend |
| `viz-backend-query` | Mover los cálculos del MOCK al backend FastAPI del tablero (SQL Server) |
| `modelo-analitico` | Diseñar datamart Fact+Dim en SQL Server |
| `opt-frontend-dashboard-ligero` | Conectar frontend al backend (sin cálculos en browser) |
| `opt-backend-cache-l1l2` | Latencia > 500ms o dataset ≥ 1M filas |
| `opt-calculos-eficientes-ram` | Cálculos server-side lentos sobre datos en caché |
| `migraciones-alembic` | Cambiar el esquema de la base (tabla, columna, índice, datos iniciales) |
| `implementacion-microservicio` | Módulo CRUD nuevo |
| `test-unit-backend-fastapi` | Pruebas unitarias del backend (después de implementar) |
| `test-unit-frontend-react` | Pruebas unitarias del frontend (después de implementar) |
| `test-e2e-playwright` | Pruebas E2E de flujo completo antes del PR |
| `validacion-codigo` | Siempre antes de abrir un Pull Request |
| `tq-ciber-audit-projectia` | Skill de la organización: auditoría de seguridad sin CRÍTICOS ni ALTOS antes de un PR a `pruebas` o `main` |

---
**Versión de la plantilla:** 1.1.0 · **Última actualización:** 2026-11-30
