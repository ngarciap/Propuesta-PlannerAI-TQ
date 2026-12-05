# API Backend Boilerplate (FastAPI)

Este proyecto es el backend de referencia para módulos de visualización BI del ecosistema **Visualización**, implementado en Python con FastAPI.

## Requisitos previos

- Python 3.12, la misma versión en local, App Service y on-prem
- SQL Server con ODBC Driver 18 (solo en modo `BACK_DB` — FASE DESA)

## Configuración del Proyecto

1. **Crear y activar un entorno virtual** (`.venv`, el nombre que usan los scripts y Playwright):
   ```bash
   python -m venv .venv
   .\.venv\Scripts\activate          # Windows; en Linux: source .venv/bin/activate
   ```

2. **Instalar dependencias**:
   ```bash
   pip install -r requirements-dev.txt
   ```
   `requirements-dev.txt` trae todo lo de `requirements.txt` más las herramientas de desarrollo: pytest y [uv](https://docs.astral.sh/uv/),
   que regenera las dependencias (abajo). Los servidores instalan solo `requirements.txt`.

### Dependencias

`requirements.txt` y `requirements-dev.txt` son archivos generados: fijan la versión exacta de cada paquete, también de los que
llegan como dependencia de otro, para que dos instalaciones del mismo commit sean idénticas en Linux y en Windows. No se editan a mano.

Para agregar, quitar o subir una dependencia se edita `requirements.in` (o `requirements-dev.in` si es solo de desarrollo) y se regeneran
los dos con `uv`, que ya está en el venv; con el venv activo:

```bash
uv pip compile requirements.in --universal --python-version 3.12 -o requirements.txt
uv pip compile requirements-dev.in --universal --python-version 3.12 -c requirements.txt -o requirements-dev.txt
uv pip sync requirements-dev.txt
```

`uv` conserva las versiones que ya están en los archivos generados y solo mueve lo necesario; `--upgrade-package <paquete>` sube uno a
propósito. Después se corren las pruebas (`pytest`, y `pytest -m integracion` si se tocó algo de base de datos).

Detrás del proxy corporativo, si `uv` falla con `invalid peer certificate` o `UnknownIssuer`, se agrega `--system-certs` a los
comandos: usa los certificados que confía Windows en vez de los propios de `uv`. No cambia el resultado.

3. **Configurar las variables de entorno**:
   Crea el archivo `.env.local` en la raíz de `<Proyecto>.API/` (ignorado por git):
   ```ini
   # Fuente de datos: BACK_MOCK (sin BD, FASE MOCK) o BACK_DB (SQL Server, FASE DESA)
   BE_USE_MOCK=BACK_MOCK

   # Desactiva la validación JWT en local
   BE_AUTH_DISABLED=true

   # Puerto del servidor
   BE_PORT=8001

   # Origen del frontend permitido por CORS
   BE_CORS_ORIGIN=http://localhost:4200

   # Directorio para almacenar los Parquet de bases planas (FASE MOCK)
   # En servidor Linux usar ruta absoluta: /data/parquet
   BE_PARQUET_DIR=./data/parquet
   ```
   > El archivo `.env` contiene placeholders `#{...}#` que Azure DevOps inyecta en pipeline.
   > `.env.local` los sobreescribe localmente — **nunca commitear valores reales**.

## Ejecución en Desarrollo

Para iniciar el servidor con recarga automática en el puerto `8001`:
```bash
python -m uvicorn main:app --port 8001 --reload   # con el .venv activado
```

Una vez levantado, con `BE_DOCS_PUBLICOS=true` en `.env.local`, puedes acceder a:
* **Documentación interactiva (Swagger UI)**: [http://localhost:8001/api/docs](http://localhost:8001/api/docs)
* **API OpenAPI Spec**: [http://localhost:8001/api/openapi.json](http://localhost:8001/api/openapi.json)

## Ejecución en Producción (Linux)

Para desplegar usando Gunicorn con trabajadores Uvicorn:
```bash
gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker -b 0.0.0.0:8001
```

### Despliegue en Azure App Service (Linux)

El pipeline de backend de `CI/` empaqueta el proyecto y Oryx
ejecuta `pip install -r requirements.txt` sobre Python 3.12 (Bullseye). Puntos clave:

1. **Startup Command** (App Service → Configuration → General Settings):
   ```bash
   gunicorn main:app -w 4 -k uvicorn.workers.UvicornWorker --bind 0.0.0.0:8001
   ```
   App Service sondea el puerto **8000 por defecto**. Como usamos 8001 (igual que en
   local), añade en App Service → Configuration → Application Settings:
   ```
   WEBSITES_PORT = 8001
   ```

2. **Driver ODBC (solo `BACK_DB`)**: `core/database.py` usa
   `DRIVER={ODBC Driver 18 for SQL Server}`. La imagen de App Service Linux **no
   trae el driver por defecto** — el `pip install pyodbc` funciona (hay wheel), pero
   en tiempo de ejecución fallará la conexión con
   `Can't open lib 'ODBC Driver 18 for SQL Server'`. Instala `msodbcsql18`
   vía startup script, o cambia a `pymssql` (no requiere driver del SO). En modo
   `BACK_MOCK` no aplica: no se crea el engine.

3. **Variables de entorno**: se configuran en el **Variable Group** de Azure DevOps,
   que reemplaza los placeholders `#{...}#` de `.env` durante el pipeline.

4. **Versión de Python**: la fija la plantilla compartida del pipeline, fuera de este
   repositorio. Confirma con DevOps que sea **3.12**: los `requirements.txt` están
   compilados para ella (pandas 3, numpy 2.5) y con otra versión el App Service no
   logra instalarlos al arrancar.

5. **Permisos de la cuenta de la base**: con `BACK_DB`, el API aplica las migraciones
   de Alembic al arrancar con `BE_DB_USER`, así que esa cuenta necesita lectura,
   escritura y **DDL** sobre la base (`database/migrations/README.md`). Si la política
   del ambiente no lo permite, hay que acordar con DevOps migrar desde el pipeline con
   otra identidad.

## Modos de Datos (`BE_USE_MOCK`)

- `BACK_MOCK` **(FASE MOCK)**: El backend sirve datos desde archivos **Parquet** generados a partir de bases planas (Excel/CSV) subidas por el frontend. No requiere base de datos. Los Parquet se almacenan en `BE_PARQUET_DIR`.
- `BACK_DB` **(FASE DESA)**: Conecta a SQL Server Azure mediante SQLAlchemy + pyodbc. Los cálculos se ejecutan server-side y el frontend solo recibe KPIs computados.

## Módulos y endpoints incluidos

| Método | Ruta | Auth | Propósito |
|---|---|---|---|
| `GET` | `/health` | No | Solo `{"status": "healthy"}`: no revela el modo ni la autenticación |
| `GET` | `/api/HealthCheck/ping` | No | Ping público: valida conectividad básica y estado de la BD |
| `GET` | `/api/HealthCheck/pingauth` | Administrador | Ping autenticado: el JWT, el modo de datos, si la autenticación está desactivada y, si la BD falla, `dbError` con el SQLSTATE y su causa típica |
| `POST` | `/api/ParquetUpload/cargar-base` | Administrador | Sube base plana (`.xlsx` o `.csv`) y la convierte a Parquet (FASE MOCK) |
| `GET` | `/api/ParquetUpload/datos-crudos` | Sí | Lee las filas crudas del Parquet almacenado (FASE MOCK) |

> Cuando `BE_AUTH_DISABLED=true`, los endpoints autenticados aceptan un usuario
> de desarrollo simulado sin requerir token real.

## Variables de entorno

Definidas en `core/config.py` (Pydantic Settings). Lee `.env` y después `.env.local`, que tiene prioridad; las variables de
entorno del proceso ganan a los dos. Los placeholders `#{...}#` sin reemplazar se tratan como vacíos y caen al valor por defecto.

| Variable | Default | Propósito |
|---|---|---|
| `BE_USE_MOCK` | `BACK_MOCK` | `BACK_MOCK` (Parquet, sin BD) o `BACK_DB` (SQL Server) |
| `BE_AUTH_DISABLED` | `false` | Solo `true` explícito desactiva la validación JWT (solo desarrollo, en `.env.local`) |
| `BE_AUTH_DISABLED_ROLES` | vacía | Roles del usuario simulado, separados por coma; vacía, todos los de `auth/roles.py` |
| `BE_JWKS_URI` | — | Endpoint JWKS del IdentityServer (validación RS256) |
| `BE_JWT_ISSUER` | — | Obligatoria con la autenticación activa: sin ella todo token se rechaza. Si el access token no trae roles (el IdentityServer de TQ los entrega solo en el id token y en userinfo), el API los pide al `userinfo_endpoint` del descubrimiento de este issuer, una vez por token |
| `BE_JWT_AUDIENCE` / `BE_JWT_CLIENT_ID` | — | Con la autenticación activa, al menos una: la primera valida el claim `aud`, la segunda el `client_id` (el cliente OIDC del WEB). Se validan las que tengan valor. El IdentityServer de TQ solo emite `aud` si el scope pertenece a un recurso de API registrado; si no, va `BE_JWT_CLIENT_ID` |
| `BE_DB_HOST` / `BE_DB_PORT` | `localhost` / `1433` | Host y puerto de SQL Server |
| `BE_DB_NAME` / `BE_DB_USER` / `BE_DB_PASS` | `""` | Credenciales de conexión |
| `BE_DB_ENCRYPT` | `true` | `Encrypt=yes\|no`, siempre explícito (el ODBC Driver 18 cifra por defecto) |
| `BE_DB_TRUST_CERT` | `false` | `TrustServerCertificate=yes` solo para un SQL Server local con certificado autofirmado |
| `BE_PORT` | `8001` | Puerto del servidor en desarrollo local |
| `BE_CORS_ORIGIN` | `http://localhost:4200` | Orígenes permitidos por CORS (separados por coma) |
| `BE_DOCS_PUBLICOS` | `false` | `true` publica Swagger, ReDoc y `openapi.json` (desarrollo y pruebas, nunca producción) |
| `BE_LIMITE_GENERAL` / `BE_LIMITE_ESCRITURA` | `300/minute` / `20/minute` | Peticiones por IP: a todo endpoint y a los de carga o proceso pesado (`@limiter.limit`) |
| `BE_MAX_ARCHIVO_MB` | `20` | Tamaño máximo de un archivo cargado; por encima responde 413 sin leerlo entero |
| `BE_PARQUET_DIR` | `./data/parquet` | Directorio de Parquet (FASE MOCK). En Linux usar ruta absoluta |

## Estructura del Código y Guías

Consulte [Documentacion.md](Documentacion.md) para un desglose detallado de la arquitectura, auditoría automática, JWT y el flujo de 3 fases BI.
