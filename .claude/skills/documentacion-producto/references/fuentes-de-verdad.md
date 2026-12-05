# Fuentes de verdad — de dónde sale cada dato del informe

Referencia de la **Fase 1**. El principio: **el repo ya sabe casi todo**. Preguntarle al usuario lo que está escrito en un
archivo produce un informe que contradice al código en cuanto alguien toca el código. Lo único que el repo no sabe es el
nombre comercial del sistema, el alcance que se quiere documentar y qué problemas reporta Soporte.

**Primero los datos ya extraídos.** `generar_reporte.js` deja en `<salida>/datos/`:

| Archivo | Lo produce | Qué trae |
|---|---|---|
| `api.json` | `extraer_api.py` (introspección de `main.app`) | OpenAPI completo, cada endpoint con su módulo, archivo y dependencias de seguridad, tablas de `Base.metadata` con columnas, FK e índices, y los **nombres** de las variables de `Settings` |
| `specs.json` | `_especificacion.js` sobre `especificaciones/especificaciones.json` | PAN (capacidades) con sus secciones (FUNC), RN, CA y límites; MOD con IND y CV; INT; reglas generales; configuración ADO; glosario |
| `arquitectura.json` | `_codigo.js` | módulos (`modules/<m>`), routers y endpoints, pantallas del frontend, tablas por módulo, conexiones y bloques |

Consulta el dato puntual con un filtro (`node -e`), nunca cargando el JSON entero. Abre el archivo fuente solo para lo que el
extractor no trae.

---

## Mapa sección → fuente

| N.º | Sección | Fuente primaria | Fuente secundaria |
|---|---|---|---|
| 1 | Resumen ejecutivo | Objetivo de los MOD y PAN | conteos de las demás secciones |
| 2 | Ficha técnica y ADO | `especificaciones/README.md` → `ado` (proyecto, area_path, epic, modo) y el remoto git | `ajustes.json → ado` (team, proceso, fuente de una lectura de ADO) |
| 3 | Roles | `<X>.WEB/src/auth/roles.ts` | `roles` de cada PAN (alcance) · «Seguridad de fila» de cada MOD |
| 4 | Matriz de acceso | `roles` de cada PAN × rutas de `App.tsx` (`RequireRol`) | dependencias de rol de los endpoints del módulo del PAN (`api.json`) |
| 5 | Reglas de autorización | dependencias de seguridad por endpoint (`api.json → rutas[].dependencias_*`) | `RequireRol`, `menuItems.tsx` (`roles`), `reglas-generales.md`, `integraciones.md` |
| 6 | Catálogo | PAN y sus secciones funcionales, IND de cada MOD | `ado:` del PAN/MOD y línea **ADO** de cada sección o IND |
| 7 | Guía de Soporte | **humano** — bloque `CURADO` | «Si falla», RN de validación, CV de conciliación, «Lo que no hace», frecuencia e INT |
| 8 | Diccionario | siglas de la especificación + glosario de `especificaciones/README.md` | **humano** — bloque `CURADO` |
| 9 | Ambientes | pipelines de `CI/`, `vite.config.ts`, comando `uvicorn` documentado, `Settings` | campos Origen, Frecuencia y Volumen de cada MOD · `FECHA_CARGUE` · `common/cache_tablero.py` |
| 10 | MER | `Base.metadata` (modelos SQLAlchemy de `modules/**/models.py` y `tables.py`) | revisión de Alembic que crea cada tabla (`database/migrations/versions/`) |
| 11 | Matriz de APIs | OpenAPI de la aplicación (`app.openapi()`) | dependencias de seguridad por endpoint · manejador de `RequestValidationError` en `main.py` |

---

## 2 — Ficha ADO

Organización y proyecto salen del remoto git; proyecto, Area Path y Epic de `especificaciones/README.md → ado`. Los
Work Items de cada PAN, MOD, sección e IND los registra la especificación (`ado:` del frontmatter y la línea
`- **ADO**:`). Lo que diga `pendiente` sale `pendiente`.

La sincronización con Azure DevOps es opcional por proyecto (`ado.modo`: `mcp`, `handoff` o `ninguno`) y la hace otro
flujo. **Este skill solo lee**: si la sesión tiene el MCP de Azure DevOps, puede consultar Team, Area Path o la jerarquía
de los Work Items cuyos IDs constan en la especificación y anotarlos en `ajustes.json → ado` con `fuente` y
`ultimaLectura`. Nunca crea, edita ni vincula Work Items. Sin MCP o sin IDs, el campo queda «No consta» y el inventario
lo dice.

## 3 — Roles

`src/auth/roles.ts` es la fuente de los claims (`ERPTQ.<Proyecto>.<Rol>`). El alcance de cada rol se calcula con los
`roles` de los PAN: el rol cuyo último segmento del claim coincide con el nombre del rol en el PAN.

> **Comprobación obligatoria.** Si el claim todavía dice `NombreProyecto`, el proyecto no reemplazó el marcador de la
> plantilla: con la autenticación activa ningún usuario real traería el rol. El borrador lo advierte; repórtalo en el
> inventario.

La seguridad de fila (atributo, condición, rol) sale del campo «Seguridad de fila» de cada MOD.

## 4 — Matriz de acceso

Una fila por PAN, agrupada por MOD. ✓ / — por cada rol que nombran los PAN. Dos columnas más:

- **Interfaz**: el `RequireRol` de la ruta del PAN en `App.tsx`; «Sin rol en la ruta» o «Ruta no enrutada» si no lo hay.
- **Servidor**: la dependencia de rol de los endpoints de los módulos que cita `codigo` del PAN. Sin ella, «Solo sesión».

Las rutas de sesión (`/auth/callback`, `/logout`) y la comodín no son pantallas de negocio.

## 5 — Reglas de autorización (doble capa)

- **Interfaz**: `RequireRol` en la ruta y `roles` en `menuItems.tsx` deciden qué se pinta.
- **Servidor**: `get_current_user` exige sesión; `exige_rol(...)` (o la dependencia de rol que tenga el API) rechaza con
  403. El extractor lee los roles del cierre de la dependencia (`exige_rol(ROL_A, ROL_B)`); si la dependencia no los
  guarda en un cierre (p. ej. `exigir_rol_admin`), muestra su nombre.
- **Modos de prueba**: `BE_AUTH_DISABLED` / `VITE_AUTH_DISABLED` apagan la autenticación y `*_AUTH_DISABLED_ROLES` simula
  un rol, solo en local.

La matriz de la sección 4 describe **qué ve cada rol**. Solo donde la columna Servidor muestra una dependencia de rol hay control del
servidor; afirmar otra cosa le da a Soporte una garantía que el sistema no ofrece. Un PAN restringido cuyos endpoints solo
exigen sesión es un **hallazgo** (control de acceso roto, OWASP A01): repórtalo y escálalo a `tq-ciber-audit-projectia`.

## 6 — Catálogo

- Unidad: el **PAN** (pantalla o proceso), agrupado por su **MOD**. Cada sección funcional del PAN (todas menos
  Historial, Lo que no hace, Indicadores y Glosario) es una fila `PAN-NN-Sk`, con k la posición de la sección.
- Solo PAN en estado `mock`, `desa` u `operativo`: los `borrador` y `retirado` no entran.
- ADO: la línea **ADO** de la sección (User Story) o, si no tiene, el `ado:` del PAN (Feature). Literal.
- Cada MOD lleva su tabla de indicadores (`IND-NN`) con su ADO y su definición.

## 9 — Ambientes y frescura

- Pipelines de `CI/`: ramas, etapas, entornos y Variable Groups por componente (`_infra.js`).
- Puertos: el comando `uvicorn main:app --port N` documentado (README del API, AGENTS.md) y `vite.config.ts`.
- Variables: nombres de `Settings` (backend) y de `import.meta.env`/`leerEnv('VITE_…')` (frontend). 🔒 por nombre
  (`PASS`, `PWD`, `SECRET`, `KEY`, `TOKEN`, `CONNECTION`).
- Origen y frescura: Origen, Frecuencia y Volumen de cada MOD; la tabla `FECHA_CARGUE` y el caché L1/L2 si existen.

> **`.env.local` no se lee nunca.** Ni para verificar ni para dar un ejemplo. `config.py` lo carga al importar la
> aplicación, pero el extractor solo escribe nombres de variables.

## 10 — Modelo entidad-relación

`extraer_api.py` importa todos los `modules/**/models.py` y `modules/**/tables.py` y recorre la `MetaData` de la `Base` de
`common` (y cualquier `MetaData` de esos módulos): tablas, columnas con su tipo de SQL Server, PK, nulabilidad, FK con su
nombre de restricción (resuelto con la convención de nombres) y `ON DELETE`, índices y restricciones únicas, y el módulo
dueño (el de la clase mapeada o el del archivo que define el `Table`). La revisión de Alembic que crea cada tabla sale
de buscar `create_table("<tabla>"` en `database/migrations/versions/`.

Hallazgo: una tabla de un módulo con FK a la de otro es una conexión `tab` en la arquitectura; muchas indican módulos
acoplados por datos.

## 11 — Matriz de APIs

Del OpenAPI que genera la aplicación, por endpoint: parámetros de ruta, query y cabecera con su tipo y obligatoriedad;
cuerpo por esquema (`$ref` resuelto un nivel) con `required` y las validaciones de Pydantic (`minLength`, `maxLength`,
`minimum`, `maximum`, `pattern`, `enum`, `minItems`, `maxItems`); respuesta 2xx con el esquema de `data` cuando va en
`ApiResponse` {`success`, `data`, `message`, `errors`}. Nunca `example` ni `default`.

Códigos: el 2xx del OpenAPI; el de validación que devuelve el manejador de `RequestValidationError` de `main.py` (400 en la
plantilla; 422 si no hay manejador); 401 si exige sesión; 403 si exige rol. Otros que lance el servicio no se listan sin
evidencia. El propósito sale del docstring del endpoint (primera frase) o del `summary`.

No se levanta el backend: se importa la aplicación con `BE_USE_MOCK=BACK_MOCK` y `BE_AUTH_DISABLED=false`, sin base de
datos.

Hallazgos para la Fase 2:

- Endpoint sin PAN (su módulo no está en el `codigo` de ningún PAN), salvo los transversales.
- Endpoint de escritura que solo exige sesión en un PAN restringido por rol.
- Endpoint sin `response_model` («no declara esquema de respuesta»).

## Sin especificación

Si no existe `especificaciones/especificaciones.json`, el skill **se detiene** y pide correr
`python scripts/validar_especificaciones.py` con el `.venv` del API activado. Si `especificaciones/` está vacía, el informe sale con
el código (arquitectura, MER, APIs) y sin catálogo; dilo en el inventario y ofrece el skill `especificacion-funcional`
para escribir los PAN y MOD. Ofrecer, no ejecutar.
