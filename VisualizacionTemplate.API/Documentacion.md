# Documentación Técnica - Backend Boilerplate ERPTQ (FastAPI & Python)

## Tabla de Contenidos
- [Visión General](#visión-general)
- [Arquitectura del Sistema](#arquitectura-del-sistema)
- [Stack Tecnológico](#stack-tecnológico)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Autenticación y Seguridad](#autenticación-y-seguridad)
- [Persistencia y Datos](#persistencia-y-datos)
- [Sistema de Auditoría](#sistema-de-auditoría)
- [Configuración y Construcción](#configuración-y-construcción)
- [Guía de Desarrollo](#guía-de-desarrollo)

---

## Visión General

El **Boilerplate Backend ERPTQ** es una base sólida construida con **FastAPI** y **Python**, diseñada para servir como núcleo de microservicios en el ecosistema de Tecnocomquímicas. Proporciona integración out-of-the-box con IdentityServer, auditoría automática de entidades y un sistema híbrido de datos (Mock/DB).

### Objetivos
- **Estandardización**: Seguir los patrones de diseño de TQ (Modularidad + Clean Architecture).
- **Seguridad**: Autenticación centralizada vía JWT/OIDC.
- **Productividad**: Reducir el tiempo de setup inicial para nuevos microservicios.
- **Auditoría**: Trazabilidad completa de quién y cuándo modifica la información.

---

## Arquitectura del Sistema

El backend sigue una arquitectura **Modular** y asíncrona basada en FastAPI, organizada por funcionalidades:

```mermaid
graph TD
    A[main.py] --> B[FastAPI App]
    B --> C[core/config.py]
    B --> D[auth/jwt_bearer.py]
    B --> E[core/database.py & common/mock_service.py]
    B --> F[Business Modules]
    
    F --> G[Routers - API Layer]
    G --> H[Services - Domain Logic]
    H --> I[SQLAlchemy Models / Pydantic Schemas - Data Layer]
```

### Principios Fundamentales
1. **Inyección de Dependencias**: Uso extensivo de las dependencias (`Depends`) de FastAPI para desacoplamiento y testing ágil.
2. **Concurrencia Inteligente**: Uso de endpoints síncronos ejecutados sobre el ThreadPool para base de datos relacional síncrona (`pyodbc`), evitando el bloqueo del event loop principal.
3. **Validación Declarativa**: Validación de contratos y schemas mediante **Pydantic**.
4. **Manejo de Errores**: Handlers globales para excepciones personalizadas que formatean las respuestas según la estructura unificada `ApiResponse`.

---

## Stack Tecnológico

Python 3.12 en todos los ambientes. Las versiones exactas están en `requirements.txt` y `requirements-dev.txt`, generados desde `requirements.in` y `requirements-dev.in` (ver `README.md`).

| Tecnología | Propósito |
|:-----------|:----------|
| **Python** | Lenguaje principal |
| **FastAPI** | Framework web API |
| **Uvicorn** | Servidor ASGI para desarrollo |
| **Gunicorn** | Servidor HTTP de producción para Linux |
| **SQLAlchemy** | ORM de persistencia de datos |
| **pyodbc** | Driver de conexión a SQL Server |
| **PyJWT**| Validación de JWT RS256 con las llaves JWKS (se recargan cada hora o ante un `kid` desconocido) |
| **Pydantic** | Schemas, tipado estricto y validaciones de datos |

---

## Estructura del Proyecto

### Árbol de Directorios

```
<Proyecto>.API/
├── main.py                         # Punto de entrada de la aplicación y configuración CORS/middlewares
├── auth/                           # Lógica de seguridad y validación JWT
│   ├── jwt_bearer.py               # Dependencia para interceptar/extraer el Bearer token
│   └── jwt_handler.py              # Descarga y validación de tokens RS256 usando JWKS
├── core/                           # Núcleo y configuraciones generales
│   ├── config.py                   # Lectura y parseo de variables de entorno mediante Pydantic Settings
│   ├── database.py                 # Configuración del motor de base de datos SQLAlchemy
│   └── response.py                 # Estructura de respuesta estandarizada (ApiResponse)
├── common/                         # Componentes transversales
│   ├── audit.py                    # Contexto thread-safe (ContextVar) para tracking del usuario actual
│   └── base_model.py               # Clase base SQLAlchemy con campos y listeners de auditoría automática (usado en FASE DESA)
├── modules/                        # Módulos de negocio modulares
│   ├── healthcheck/                # Ping público/autenticado para validar conectividad end-to-end
│   │   ├── models.py               # Dataclass HealthCheckStatus
│   │   ├── schemas.py              # Esquema Pydantic de respuesta
│   │   ├── service.py              # Lógica de chequeo de conectividad
│   │   └── router.py               # Endpoints GET /ping y GET /pingauth
│   └── parquet_upload/             # Flat file upload and raw row reading (MOCK PHASE)
│       ├── schemas.py              # UploadResponse and RawDataResponse
│       ├── service.py              # Excel/CSV → Parquet conversion (save) and reading (read)
│       └── router.py               # POST /cargar-base — GET /datos-crudos (path: {BE_PARQUET_DIR}/data/base_plana.parquet)
│   # Cada módulo nuevo de visualización BI sigue la misma estructura: schemas / service / router
├── tests/                          # pytest: conftest.py con las fixtures, una carpeta por módulo
├── pytest.ini
├── requirements.in                 # Dependencias directas (se edita a mano)
├── requirements-dev.in             # requirements.in + pytest
├── requirements.txt                # Generado con uv: versiones exactas para los servidores
├── requirements-dev.txt            # Generado con uv: requirements.txt + pruebas
└── README.md                       # Guía de inicio rápido
```

---

## Autenticación y Seguridad

### Integración OIDC
El sistema valida tokens emitidos por la **Autoridad IdentityServer TQ**.

- **JWKS (JSON Web Key Sets)**: Se descargan las llaves públicas automáticamente del issuer de TQ para validar la firma digital (RS256) sin requerir secretos compartidos.
- **Roles**: Se extraen los claims del token JWT para verificar que el usuario cuente con los permisos mínimos requeridos.

### Certificados TLS de la descarga de llaves

La descarga de las llaves (`BE_JWKS_URI`) siempre valida el certificado del IdentityServer: es lo que garantiza que las llaves con las que
se verifican los tokens vienen del IdentityServer real y no de un intermediario. Si falla con `CERTIFICATE_VERIFY_FAILED`, no se desactiva
la validación: se identifica quién firma el certificado que recibe la máquina y se corrige esa causa.

### Modo Desarrollo (`BE_AUTH_DISABLED`)
Para facilitar el desarrollo local, se puede desactivar la validación de tokens en el archivo de entorno `.env`:
- Si `BE_AUTH_DISABLED=true`, el backend simula un usuario de desarrollo y permite el acceso sin token. Tiene los roles de
  `BE_AUTH_DISABLED_ROLES` (nombres completos separados por coma) o, si está vacía, todos los de `auth/roles.py`. El frontend lleva la
  misma lista en `VITE_AUTH_DISABLED_ROLES`.

### Roles por endpoint
Los nombres de rol están en `auth/roles.py`, iguales a los de `src/auth/roles.ts` del frontend. Un endpoint que solo usan algunos roles
depende de `exige_rol(...)` (`auth/jwt_bearer.py`) en lugar de `get_current_user`, y responde 403 a los demás.

---

## Persistencia y Datos

### Sistema Híbrido DB/Mock
Controlado por la variable de entorno `BE_USE_MOCK`:

1. **`BACK_MOCK`** (FASE MOCK): El backend expone bases planas como Parquet usando `pandas` + `pyarrow`. El frontend sube Excel/CSV → el backend convierte y almacena en `BE_PARQUET_DIR` → el frontend recupera filas crudas y calcula los KPIs en el browser. No requiere base de datos real.
2. **`BACK_DB`** (FASE DESA): Conexión real a SQL Server Azure usando SQLAlchemy + `pyodbc`. El backend computa los KPIs server-side desde el datamart (Fact + Dim) y el frontend solo renderiza los resultados.

> **SQLAlchemy** se usa únicamente en FASE DESA para leer el datamart analítico. En FASE MOCK, `database.py` importa pero no abre ninguna conexión.

---

## Sistema de Auditoría

El sistema implementa un mecanismo transparente y thread-safe mediante:

1. **`get_current_user`** (`auth/jwt_bearer.py`): al validar el token registra su `username` en un `ContextVar`, aislado por request, que heredan el endpoint y su sesión de base. Un endpoint sin autenticación escribe como `system`.
2. **SQLAlchemy Event Listeners**: Escucha las operaciones `before_insert` y `before_update` en las entidades que heredan de `AuditableBase`, inyectando de forma automatizada los campos `creadoPor`, `creadoEn`, `actualizadoPor` y `actualizadoEn` tomando el usuario almacenado en el contexto.

---

## Guía de Desarrollo

### 1. Iniciar Proyecto localmente

1. Configurar un entorno virtual (opcional pero recomendado):
   ```bash
   python -m venv .venv
   .\.venv\Scripts\activate          # Windows; en Linux: source .venv/bin/activate
   ```
2. Instalar dependencias (`requirements-dev.txt` incluye las de ejecución y las de pruebas):
   ```bash
   pip install -r requirements-dev.txt
   ```
3. Ejecutar el servidor de desarrollo:
   ```bash
   uvicorn main:app --port 8001 --reload
   ```
   Acceso a Swagger, con `BE_DOCS_PUBLICOS=true` en `.env.local`: `http://localhost:8001/api/docs`
4. Ejecutar las pruebas (skill `test-unit-backend-fastapi`):
   ```bash
   pytest                  # unitarias, sin base de datos
   pytest -m integracion   # contra una base SQL Server desechable, con BE_USE_MOCK=BACK_DB
   ```

### 2. Crear un Nuevo Módulo de Visualización BI
1. Crear una carpeta bajo `modules/[nombre_modulo]` (snake_case).
2. Crear los archivos `schemas.py`, `service.py` y `router.py`.
   - `models.py` solo si el módulo requiere entidades SQLAlchemy propias (FASE DESA con escritura).
3. Registrar el router en `main.py` con `app.include_router(router, prefix="/api")`.
4. El prefijo del `APIRouter` dentro de `router.py` debe ser PascalCase (ej. `/MiModulo`) para coincidir con la convención del frontend.

### 3. Variables de Entorno y `.env.local`

El archivo `.env` contiene **solo placeholders** de Azure DevOps (`#{VARIABLE}#`) y nunca debe editarse manualmente. Para desarrollo local, crea un archivo `.env.local` en la raíz de `<Proyecto>.API/` que **sobreescribe** los placeholders:

```ini
# <Proyecto>.API/.env.local — desarrollo local (NO commitear)
BE_USE_MOCK=BACK_MOCK
BE_AUTH_DISABLED=true
BE_PORT=8001
BE_CORS_ORIGIN=http://localhost:4200
```

> `.env.local` está en `.gitignore`. Nunca commitear valores reales de conexión.

Variables clave:
- `BE_PORT`: Puerto de la API (por defecto 8001).
- `BE_USE_MOCK`: `BACK_MOCK` para FASE MOCK (Parquet en disco; con `BE_DB_NAME` configurado también abre la base y migra, para guardar los planes: ADR 0002 del proyecto), `BACK_DB` para FASE DESA (SQL Server Azure).
- `BE_AUTH_DISABLED`: `true` omite validación JWT (solo desarrollo). `false` en todos los demás entornos.
- `BE_CORS_ORIGIN`: Origen del frontend permitido por CORS (por defecto `http://localhost:4200`).
- `BE_PARQUET_DIR`: Directorio raíz donde se almacenan los Parquet de bases planas. En desarrollo: `./data/parquet`. En servidor Linux: `/data/parquet` (permisos 755).

Para conectar a SQL Server real (modo `BACK_DB`), agregar también:

```ini
BE_DB_HOST=<servidor>
BE_DB_NAME=<base_de_datos>
BE_DB_USER=<usuario>
BE_DB_PASS=<contraseña>
BE_DB_PORT=1433
BE_DB_ENCRYPT=true
BE_DB_TRUST_CERT=false
```

### 4. Módulos de Visualización BI (3 Fases)

Los módulos de tableros/dashboards siguen un flujo de 3 fases progresivas. No saltarse fases.

**FASE MOCK** — Prototipo con datos reales (Parquet) o datos IA:
- Los archivos Excel de entrada están en `insumos/` en la raíz del proyecto (**READ-ONLY — nunca modificar**).
- El frontend sube el Excel/CSV al endpoint `POST /api/ParquetUpload/cargar-base`.
- El módulo `parquet_upload` lo convierte a Parquet con `pandas` + `pyarrow` y lo guarda en `{BE_PARQUET_DIR}/data/base_plana.parquet`.
- El frontend recupera filas crudas con `GET /api/ParquetUpload/datos-crudos` y calcula los KPIs en el browser.
- Directorio Parquet en servidor Linux: `/data/parquet/data/` (permisos 755). **Nunca dentro de `insumos/`**.
- Rutas de archivo siempre via `os.path.join()` y `os.makedirs()` — **nunca rutas hardcodeadas con `\` ni `C:\`**.

**FASE DESA** — Backend FastAPI + SQL Server Azure:
- Los cálculos migran del browser al backend (ver skill `viz-backend-query`).
- El endpoint computa los KPIs server-side usando SQLAlchemy 2.0+ + `pyodbc` para conectar al datamart (Fact + Dim).
- El frontend solo recibe el resultado computado (payload reducido) y renderiza — sin cálculos en browser.

**FASE OPT** — Caché L1/L2 para 1M+ filas:
- Caché L1: datos desnormalizados en RAM del servidor Linux.
- Caché L2: resultados por hash de los parámetros de filtro.
- Ver skills `opt-backend-cache-l1l2` y `opt-calculos-eficientes-ram`.

### HealthCheck — Ping de Conectividad
El módulo `healthcheck` implementa dos endpoints simples para validación end-to-end front-back:
- **`GET /HealthCheck/ping`**: Público, sin autenticación. Valida que el backend está en línea.
- **`GET /HealthCheck/pingauth`**: Requiere JWT con el rol Administrador. Valida autenticación + conectividad.

Ambos devuelven `timestamp`, `dbConnected` y `message`. Solo el autenticado agrega `mode` (BACK_MOCK/BACK_DB), `authDisabled` y, si la base
falla, `dbError`: el SQLSTATE y su causa típica (`08001`: servidor inalcanzable o certificado rechazado; `28000`: credenciales; `IM002`:
driver ODBC), nunca el texto del error, que va al log. **No tienen almacenamiento persistente** — cada ping es stateless.

> Para iniciar una visualización nueva: usar el agente **`@crear-dashboard-bi`** o el skill `viz-mock-frontend`.

---

---

## Cambios Recientes (2026-06-04)

- **`mock_service.py`**: Eliminado. El patrón de FASE MOCK en proyectos BI es Parquet en disco, no CRUD en memoria.
- **`parquet_upload`**: New generic MOCK PHASE module. Receives Excel/CSV, converts to Parquet and exposes raw rows. Reusable for any dashboard by passing the module name as a route parameter.
- **HealthCheck**: Simplificado a ping stateless (sin almacenamiento). Devuelve estado de conectividad en tiempo real.
- **`BE_PARQUET_DIR`**: Nueva variable de entorno que centraliza la ruta raíz de los Parquet.
- **SQLAlchemy**: Clarificado que se usa únicamente en FASE DESA (lectura de datamart SQL Server).
- **Documentación**: Actualizada para reflejar arquitectura de 3 fases BI sin dependencias de MockService.

**Última actualización**: 2026-06-04
**Versión**: 1.2.0
