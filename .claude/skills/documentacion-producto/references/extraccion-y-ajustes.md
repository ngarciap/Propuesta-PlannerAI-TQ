# Extracción automática y archivo de ajustes

Cómo deducen los scripts las fuentes, las **áreas de negocio** (módulos del informe), los módulos y bloques del código y
sus conexiones, y cómo corregir lo que no acierten **sin preguntar al usuario**: escribiendo `<salida>/ajustes.json`
(ejemplo en [`assets/ajustes.ejemplo.json`](../assets/ajustes.ejemplo.json)) y volviendo a correr `generar_reporte.js`.

## 1. Fuentes que se descubren

`_fuentes.js` recorre el repositorio sin entrar en `node_modules`, `.venv`, compilados ni carpetas ocultas:

| Fuente | Cómo se reconoce |
|---|---|
| Backend | carpeta (hasta 3 niveles) con `main.py` y `fastapi` en `requirements.in`/`requirements.txt` (siguiendo `-r`) |
| Frontend | `package.json` con `react` (o `vue`, `@angular/core`, `svelte`) |
| Especificación | `especificaciones/especificaciones.json` (o `--especificaciones`) |
| Documentación | `.md` bajo `docs/`, `documentacion/`, `wiki/`, `recursos/` y en la raíz |
| Despliegue | pipelines de `CI/`, `.github/workflows/*`, `Dockerfile*`, compose, Helm/Kubernetes, IaC, `web.config` (solo nombres) |
| Migraciones | revisiones de Alembic en `<API>/database/migrations/versions/*.py` |
| Git | remoto (SSH → HTTPS, sin credenciales), rama y último commit |
| Stack | versión mayor de FastAPI, Pydantic, SQLAlchemy, React, Vite; motor por su driver (`pyodbc` → SQL Server); librerías clave de pip y npm |

## 2. Especificación

`_especificacion.js` lee el JSON que genera `scripts/validar_especificaciones.py` y lo adapta al modelo del informe:

| Especificación | En `specs.json` |
|---|---|
| `PAN` en `mock`, `desa` u `operativo` | una **capacidad**: `id`, `nombre`, `tipo`, `ruta`, `modelo`, `codigo`, `ado`, `estado`, `descripcion`/`proposito` = Objetivo, `actores` = roles, `rns` = sus RN, `lims` = Fuera de alcance + Lo que no hace |
| Sección funcional del PAN | una **FUNC** `PAN-NN-Sk`: `descripcion` = Qué ve + Qué puede hacer, `pagina` = Captura, `alternos` = Si falla, `criterios` = CA, `rn`, `indicadores`, `filtros`, `ado` |
| `MOD` | un **modelo**: Objetivo, campos (Granularidad, Origen, Frecuencia, Seguridad de fila, Jerarquías…), `inds` con su texto y sus CV, RN y límites |
| `INT` | una **integración** con tipo (automática o manual) y sus campos |
| `reglas-generales.md` | `reglas_generales` (las `[técnica]` marcadas) |
| README | `configuracion` (ADO) y `glosario` |

Los IDs `PAN-NN-FA` (Fuera de alcance) y `PAN-NN-NHk` (Lo que no hace) son posicionales: los pone el adaptador para
anclar las filas, no existen en la especificación.

## Áreas de negocio

Los **módulos del informe** son áreas de negocio, no carpetas del código. Por defecto, **un área por MOD**: agrupa los PAN
cuyo `modelo` es ese MOD, con el nombre y el objetivo del MOD, sus indicadores (tabla `IND`) y su ficha (granularidad,
origen, frecuencia, seguridad de fila). Un PAN sin MOD queda como área propia, con aviso.

Si el negocio agrupa distinto, fíjalo en `ajustes.json → areas`:

```json
"areas": {
  "comercial": { "nombre": "Seguimiento comercial", "capacidades": ["PAN-01", "PAN-02"], "descripcion": "(opcional)" }
}
```

Cada PAN va en un área; los indicadores del área son los de los MOD de sus PAN.

## 3. Módulos y bloques del código

- **Módulo** = carpeta `<API>/modules/<m>`. Endpoints, dependencias de seguridad y tablas salen de `extraer_api.py`:
  - el módulo de un endpoint es el de `route.endpoint.__module__` (`modules.<m>.router`); los endpoints fuera de
    `modules/` (p. ej. `/health` en `main.py`) van a «Plataforma y transversales»;
  - un **router** por archivo (`router.py`, `router_*.py`) con la base común de sus rutas;
  - **servicios** = clases `*Service`, `*Servicio`, `*Repository`, `*Client` de los `.py` del módulo.
- **Bloque** = nombre del MOD del PAN principal del módulo; los módulos sin PAN van a «Plataforma».
- **Seguridad por endpoint** (recorriendo `route.dependant`): `get_current_user` u otra dependencia de sesión → guard
  `jwt`; una dependencia cuyo nombre contiene `rol` → guard `rol` con los roles de su cierre (`exige_rol(...)`) o, si no
  los guarda, su nombre; `APIKeyHeader`/`APIKeyQuery` → `apikey`. Sin ninguna → público.

## 4. Pantallas del frontend

- Rutas de `<Route path=… element={<X/>}>` (las envolturas `Require*`, `*Layout`, `Suspense` se ignoran) y de objetos
  `{ path, element }`; el `roles={[…]}` de `RequireRol` queda en la pantalla.
- Llamadas al API: literales `/api/…` o la base de un router junto a `fetch`, `super(…)`, repositorios o servicios.
- **Dueño de una pantalla** = el módulo al que más llama. Una carpeta del frontend con el mismo nombre que un módulo del
  API (`src/modules/healthcheck` ↔ `modules/healthcheck`) es de ese módulo.

## 5. Conexiones entre módulos

| Tipo | Significa | Se detecta con |
|---|---|---|
| `cod` | El código de A importa código de B | `from modules.<b>… import …` en los `.py` de A |
| `http` | Pantallas de A llaman al API de B | llamadas de las pantallas cuyo dueño es A |
| `tab` | Una tabla de A tiene FK a una tabla de B | `Base.metadata` |
| `ext` | Sistema externo | INT con «Entra por: PAN-NN» → módulos de ese PAN; `.py` con `httpx`/`requests`/`aiohttp` → sistema nombrado por la variable `settings.*_URL` |

## 6. PAN ↔ módulos de código

Cada PAN se asigna a los módulos de las carpetas que cita en `codigo` (las del API por nombre de carpeta y las del
frontend por el dueño de la carpeta); si no cita ninguna que exista, al dueño de la pantalla de su `ruta`. Sin
heurísticas de parecido. El primero es el principal. Se fija con `ajustes.modulos.<id>.capacidades`.

## 7. Archivo de ajustes

`<salida>/ajustes.json` (o `--ajustes <ruta>`). Todas las claves son opcionales:

| Clave | Efecto |
|---|---|
| `proyecto.nombre` | Nombre del sistema en el informe (si no, la carpeta del repositorio) |
| `ado: { team, proceso, organizacion?, proyecto?, areaPath?, epic?, ultimaLectura, fuente }` | Datos de ADO que no están en `especificaciones/README.md`, **solo** con evidencia (ver [fuentes-de-verdad.md, sección «Ficha ADO»](fuentes-de-verdad.md#2--ficha-ado)) |
| `areas.<id>: { nombre, capacidades: [PAN], descripcion? }` | Módulos del informe ([Áreas de negocio](#áreas-de-negocio)) |
| `salida.copias: [rutas]` | Copias del HTML final, relativas a la raíz del proyecto |
| `raices.backend` / `raices.frontend` / `raices.migraciones` | Carpetas a analizar cuando no siguen las convenciones |
| `modulos.<id>.nombre` / `.dominio` / `.descripcion` | Nombre legible y bloque del módulo |
| `modulos.<id>.fusionar: [ids]` · `.ocultar: true` · `.capacidades: [PAN]` | Une, oculta o fija los PAN de un módulo |
| `dominios.orden` / `dominios.nombres` | Orden de los bloques y renombres |
| `frontend.<carpeta>: <idModulo>` · `paginas.<Componente>: <idModulo>` | Dueño de una carpeta o pantalla del frontend |
| `externos: [{ id, nombre, patrones }]` | Nombra un sistema externo detectado en el código |
| `iconos: { <idÁrea>: <clave de assets/iconos.json> }` | Ícono de un módulo en la barra lateral |
| `ignorar: [regex]` | Rutas del frontend que no se analizan |
| `patrones: { excluir: [id], agregar: [...] }` | Quita un falso positivo o añade un patrón con evidencia propia ([arquitectura-patrones.md](arquitectura-patrones.md)) |

## 8. Límites conocidos

- Requiere importar la aplicación: el Python del API con sus dependencias (`--python` si no es `<API>/.venv`). Si falta
  una dependencia, `extraer_api.py` se detiene con el error y el informe no se genera.
- Una ruta registrada fuera de `modules/` o un endpoint montado con `app.mount` no tiene módulo.
- Llamadas HTTP del frontend armadas en tiempo de ejecución pueden no detectarse (`paginasSinModulo`).
- Las tablas creadas solo por SQL en una revisión de Alembic, sin modelo, no aparecen en el MER.

## 9. Secuencias candidatas y evidencia de infraestructura

- **`secuencias`** (`_secuencias.js`): una candidata es una sección con 2 o más participantes entre roles, otros PAN
  citados y sistemas externos; se excluyen consultas y filtros de solo lectura. Se eligen hasta 10.
  `node scripts/consultar_spec.js --func PAN-01-S1` imprime lo necesario de esas secciones.
- **`infraestructura`** (`_infra.js`): ambientes, pipelines, alojamiento, motor, sistemas externos y componentes;
  `suficiente` aplica el umbral de [contenido-secciones.md](contenido-secciones.md), sección 9. Solo nombres y tipos.
