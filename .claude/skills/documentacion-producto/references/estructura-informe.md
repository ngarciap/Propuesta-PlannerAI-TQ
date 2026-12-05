# Estructura del informe — las once secciones

Referencia de la **Fase 3**. El orden y la numeración son fijos: Soporte aprende a saltar a "la 4" para
ver quién accede a qué, y a "la 7" cuando tiene un caso en la mano. **No agregues ni reordenes
secciones**; si sobra información, va como subsección.

Las secciones 1 a 9 describen el sistema **desde la interfaz**, que es como lo ve Soporte. La 10 y la 11
son los **anexos técnicos**: el modelo de datos y el contrato del backend, para el segundo nivel de
soporte y para quien integre otro sistema. Van al final para que la numeración de las demás no cambie.

El `PRODUCT.md` es la fuente que se revisa en PR; el `PRODUCT.html` es lo que recibe Soporte. **El HTML no se escribe
a mano**: `armar_reporte.js` lee el `.md` en cada armado y pone cada sección en su página del informe (tabla de
[contenido-secciones.md, sección 2](contenido-secciones.md#2-páginas-y-condiciones)), así los dos salen siempre juntos.

## Cómo se escribe el `.md` para que el HTML salga bien

Markdown normal (se ve bien en VS Code, Azure DevOps y GitHub), con estas convenciones que el renderizador
(`scripts/_producto.js`) traduce a los bloques del informe:

| En el `.md` | En el HTML |
|---|---|
| `## N. Título` dentro de su bloque `AUTO`/`CURADO` | Título de la sección (el número se omite) |
| `### …` y `####` | Subtítulos, **sin numeración** (el número de sección no es parte del título: «Base de datos», no «9.3 Base de datos»); `### Menú X {#catalogo-x}` fija el `id` del ancla |
| Tablas GFM | Tabla con `thead`, `scope` y recuadro con scroll. Una columna que solo tiene ✓ y — es una matriz: cada celda lleva el texto oculto «Sí»/«No» para lector de pantalla |
| `> [!NOTE]` · `> [!WARNING]` · `> [!CAUTION]` · `> [!IMPORTANT]` | Nota informativa · advertencia · peligro · alerta |
| `<details id="api-…">` + `<summary>…</summary>` (cada uno en su línea) y Markdown dentro | Desplegable; con `id`, destino de enlaces (`[ruta](#api-…)`) y del buscador |
| `<span class="pill pill-rol-N">Rol</span>` | Píldora del rol con punto de color (N = 1 a 8, un color por rol) |
| Primera celda vacía en una fila de tabla | Continúa el grupo de la fila anterior (rowspan): así se agrupan las pantallas bajo su menú en la matriz de acceso |
| `<span class="wid-badge">428000</span>` | ID de Work Item enmarcado (en menús, pantallas y ficha ADO); en una columna `ID`/`ADO` el número se resalta solo |
| `<summary>PAN-NN — Pantalla <span class="summary-right"><span class="pill">Rol</span> · tipo · Feature ID · N secciones</span></summary>` | Desplegable con la meta alineada a la derecha: roles en píldoras, tipo de PAN, Feature de ADO y cantidad de secciones (`borrador_producto.js` lo arma desde la especificación) |
| ` ```mermaid erDiagram ` | MER dibujado en SVG sin red (`_mer.js`); otros bloques Mermaid se dibujan con Mermaid |
| `**negrita**`, `*cursiva*`, `` `código` ``, `[texto](#ancla)` o `https://…`, `<br>`, `<kbd>` | Igual. Cualquier otra etiqueta HTML se escapa: no pegues HTML suelto |

El `.md` lleva al inicio la marca **«Uso interno»** (el verificador la exige en los dos archivos).

---

## Marcadores de bloque en el `.md`

Cada sección va envuelta, con estos identificadores. Es lo que permite regenerar sin destruir el
conocimiento humano:

| N.º | Identificador | N.º | Identificador |
|---|---|---|---|
| 1 | `s1-resumen` | 7 | `s7-guia-soporte` |
| 2 | `s2-ficha` | 8 | `s8-diccionario` |
| 3 | `s3-roles` | 9 | `s9-ambientes` |
| 4 | `s4-matriz-acceso` | 10 | `s10-mer` |
| 5 | `s5-reglas` | 11 | `s11-apis` |
| 6 | `s6-catalogo` | | |


```markdown
<!-- AUTO:INICIO s4-matriz-acceso -->
## 4. Matriz de acceso por pantalla y proceso
...
<!-- AUTO:FIN s4-matriz-acceso -->
```

| Tipo | Secciones | Al regenerar |
|---|---|---|
| `AUTO` | 1, 2, 3, 4, 5, 6, 9, 10, 11 | Se reescriben completas desde las fuentes |
| `CURADO` | 7, 8 | Se copian **literalmente** del archivo anterior |

Si un bloque `AUTO` fue editado a mano (cambió respecto de lo que generarías), **no lo sobrescribas en
silencio**: repórtalo como `bloque_alterado` y deja que el usuario decida. Normalmente significa que la
fuente está mal y alguien lo corrigió en el documento — que es un hallazgo, no un estorbo.

---

## 1. Resumen ejecutivo

Qué es el sistema, qué preguntas de negocio responde (Objetivo de los MOD) y qué procesos soporta (PAN de tipo
proceso o configuración), y el tamaño en números (la tabla la pone el borrador). Tres o cuatro párrafos como máximo, en
lenguaje de negocio.

Cierra con una **caja de estado** honesta: cuántos PAN tienen Feature de ADO y si hay advertencias estructurales
(claims con el marcador de la plantilla, PAN sin código). Quien lee el informe necesita saber cuánto puede confiar en él.

## 2. Ficha técnica y trazabilidad ADO

La redacta `borrador_producto.js`: Organización (remoto git), Proyecto, Area Path y Epic (`especificaciones/README.md →
ado`), modo de sincronización (`ado.modo`), Team y Proceso (`ajustes.json → ado`, solo con evidencia; si no, «No consta en
el repositorio»), Composición (MOD, PAN, secciones, IND), repositorio, rama, **commit corto de generación** y fecha. El
commit es lo que permite responder "¿este informe corresponde a lo que está desplegado?".

## 3. Roles de seguridad

| Rol (etiqueta) | Nombre técnico (claim) | Alcance funcional |
|---|---|---|

Siempre estas tres columnas (sin «Origen» ni «Dónde se asigna»). La etiqueta se escribe en texto plano y el renderizador la
pone en su píldora de color (el mismo color en todo el documento: matriz, catálogo, actores); el nombre técnico va en
`<code>` (el claim de `roles.ts`). El alcance lo calcula el borrador con los PAN que nombran ese rol; si ningún PAN lo
nombra, queda un marcador que se resuelve con una frase de qué puede hacer el rol.

Debajo, la **seguridad de fila** de cada MOD (atributo, condición, rol): se describe **la regla**, nunca las personas ni
sus correos.

## 4. Matriz de acceso por pantalla y proceso

Una tabla por MOD: `Pantalla o proceso | Ruta | <Rol 1> | <Rol 2> | … | Interfaz | Servidor`, ✓ o — por rol según los
`roles` del PAN. **Interfaz** dice si la ruta lleva `RequireRol`; **Servidor**, si los endpoints de los módulos del PAN
exigen un rol (dependencia de rol) o solo sesión.

Lleva **siempre** la advertencia de que las marcas son visibilidad de interfaz y que el control del servidor existe solo
donde la columna Servidor muestra una dependencia de rol (un `> [!CAUTION]` al inicio). Sin esa advertencia la tabla
miente por omisión.

## 5. Reglas generales de autorización

En la vista técnica de Usuarios, roles y permisos: **Doble capa** (interfaz: `RequireRol` y `roles` del menú; servidor:
las dependencias de seguridad de FastAPI que existan, con su cuenta de endpoints; modos de prueba `*_AUTH_DISABLED` y
`*_AUTH_DISABLED_ROLES`), **Patrón del backend** (qué exige la lectura y qué la escritura), **Filtros adicionales sobre el
rol** (seguridad de fila), **Operaciones que disparan procesos externos** (las INT: tipo, qué hace, cuándo, si falla) y
**Reglas generales de la especificación** (incluidas las `[técnica]`).

Lo de las integraciones le importa a Soporte más que ninguna otra cosa de la sección: es la diferencia entre "reintenta"
y "no reintentes, el cargue de mañana lo trae".

## 6. Catálogo de pantallas y procesos

Un `### <módulo de negocio> {#catalogo-<slug>}` por área (cada uno va a la vista técnica de su módulo), con un
`<details>` por PAN (resumen: `PAN-NN — nombre`, roles, tipo, Feature de ADO, número de secciones). Dentro, tabla de
tres columnas: `ADO` · `Sección` (`PAN-NN-Sk — título`) · `Resumen` (una frase de Qué ve, en indicativo). Al final de cada
área, un `<details>` «Indicadores» con `ADO` · `IND-NN — nombre` · `Definición`.

Cobertura obligatoria del **100 %** de los PAN en `mock`, `desa` u `operativo`.

El `<h3>` de cada menú necesita `id="catalogo-<slug>"`: es el destino del sub-nav del sidebar, y el
validador falla si el ancla no resuelve.

## 7. Guía rápida para Soporte — `CURADO`

**Mínimo diez casos**, y todos los que el sistema necesite si por su naturaleza tiene más (cubriendo, según lo que tenga: acceso y permisos, inicio de sesión y claves, datos o registros que no aparecen, cargas e importaciones, envíos a otros sistemas, impresión y exportación, dispositivos y lectores, trabajo sin conexión, aprobaciones y bloqueos de negocio). **Solo casos que un usuario cualquiera vive, reporta o pregunta en su trabajo diario**, nunca situaciones técnicas o de ambiente que el usuario no ve (opciones de prueba, modos demo, códigos HTTP, nombres de guards o de variables). Se escriben **en el lenguaje del usuario** («no me deja confirmar», «no me aparece la lista»), no como los nombraría un desarrollador. "Veo Acceso Denegado", no "fallo de autorización del claim".

Cada uno: síntoma → diagnóstico concreto (qué mirar, en qué orden) → resolución → **a quién escalar si
no es un defecto de este sistema** (Seguridad para altas de rol, Infraestructura para credenciales,
Integración para procesos externos). Sin el destino de escalamiento la guía deja a Soporte a mitad de
camino.

**Solo con lo que consta en el repo**: cada caso sale de una regla, un criterio, un flujo alternativo o un mensaje del sistema (y lo cita en una línea *Fuente* al final), pero el texto del caso no nombra piezas de código; y el destino de
escalamiento solo se nombra si el repo lo declara (un rol de la especificación); si no consta, se omite. Fuentes que la
especificación ya trae:

- «La cifra no cuadra con mi reporte» → el `CV` de conciliación del `IND` y la cadena del insumo (Origen del MOD, INT).
- «No veo los datos de ayer» → Frecuencia del MOD, la hora de la INT y su «Si falla»; la fecha del último cargue
  (`FECHA_CARGUE`).
- «No veo la pantalla» o «Acceso denegado» → los `roles` del PAN (sección 4) y los claims de `roles.ts`.
- «El cargue fue rechazado» → los puntos «Si falla» del PAN de proceso y sus `RN` de validación.
- «¿Por qué no puedo…?» → «Fuera de alcance» y «Lo que no hace» del PAN o del MOD.
- «Este total no es la suma» → el `Tipo` del `IND` (no aditivo) y su «Cómo leerlo».

## 8. Diccionario de siglas y abreviaturas — `CURADO`

Orden alfabético. Sigla · significado · **qué significa en este documento**. La tercera columna es la
que aporta: `CA` es "criterio de aceptación" en todo el repo, pero en el informe aparece como parte del
identificador de trazabilidad, y conviene decirlo.

Incluye las siglas de la especificación (`PAN`, `MOD`, `IND`, `CV`, `CA`, `RN`, `INT`), las técnicas (`ADO`, `API`,
`JWT`) y, en una tabla aparte, el **glosario del negocio** de `especificaciones/README.md`.

## 9. Acceso a ambientes y puesta en marcha

La redacta `borrador_producto.js` desde pipelines, manifiestos, código y especificación: Ambientes (ambiente, rama, etapa,
URL), Puertos (comando `uvicorn` documentado y `vite.config`), Base de datos (motor, ORM, migraciones de Alembic y
variables `BE_DB_*` por nombre; Variable Group de cada ambiente), Requisitos de software, Variables de entorno (nombres de
`Settings` y de `import.meta.env`, agrupados; 🔒 las sensibles), Pasos para levantar el ambiente local, Ambientes y
pipelines de despliegue, y **Origen y frescura de los datos** (Origen, Frecuencia y Volumen de cada MOD, `FECHA_CARGUE`,
caché L1/L2). Lo que no consta (p. ej. las URLs) se dice así. Nunca valores, ni ejemplos de valores.

Si el sistema tiene un modo de desarrollo sin el proveedor de identidad (p. ej. variables `*_AUTH_DISABLED`), se
documenta lo que hace cada una según el código y la advertencia de que es solo para desarrollo local, si el código
lo restringe así. Nunca se describe un ambiente desplegado como si funcionara de ese modo.

## 10. Modelo entidad-relación (MER)

Qué datos guarda el sistema y cómo se relacionan. Tres subsecciones:

- **Diagrama**, uno por área de negocio (o por módulo si la tabla no tiene PAN). Muestra solo las claves (PK, FK) y las
  relaciones; con más de 16 entidades, se parte.
- **Entidades**: las tarjetas de la página Modelo de datos (columnas con su tipo de SQL Server, nulos, claves e
  índices) las arma el script desde `Base.metadata`; el `.md` no las repite. Los cuatro campos de auditoría de
  `AuditableBase` aparecen como columnas de cada tabla que la hereda.
- **Relaciones**: entidad · cardinalidad en palabras (`1 a 0..N`) · entidad relacionada · clave foránea con el nombre de
  su restricción y su `ON DELETE`. Es la lectura del diagrama sin el diagrama.

En el `.md`, el diagrama es un bloque ` ```mermaid erDiagram ` (se ve en VS Code y GitHub; en Azure DevOps depende de la versión de su renderizador de Mermaid),
seguido
de las dos tablas. **Ese bloque es la única fuente del diagrama**: al armar el HTML, `scripts/_mer.js` lo
convierte en SVG sin red. Sintaxis aceptada:

````markdown
```mermaid
erDiagram
    Proveedores ||--o{ OrdenesCompra : "recibe"
    Proveedores {
        int id PK
        nvarchar nit UK "NIT sin dígito de verificación"
        nvarchar razonSocial
    }
    OrdenesCompra {
        int id PK
        int proveedorId FK
    }
```
````

Cardinalidades: `||` exactamente uno, `|o`/`o|` cero o uno, `}o`/`o{` cero o muchos, `}|`/`|{` uno o
muchos. `--` es una relación identificadora; `..`, no identificadora (línea discontinua).

El informe describe **estructura, nunca datos**: ni filas de ejemplo, ni valores por defecto que
revelen configuración, ni conteos de registros.

## 11. Matriz de APIs del backend

El contrato de cada endpoint implementado: qué recibe y qué devuelve. Le sirve a Soporte para leer un
error de red con criterio ("el 400 dice que falta `url`") y al equipo que integre otro sistema.

- **Contrato común**, en una nota al inicio: prefijo `/api`, encabezado `Authorization: Bearer`, y que request y response
  salen del OpenAPI de la aplicación.
- **Matriz por área**: método · ruta · propósito (docstring o `summary`) · parámetros de ruta · acceso · PAN · router.
  Cada ruta enlaza a su detalle.
- **Detalle**: un `<details id="api-…">` por endpoint con tres tablas:
  - **Request**: parámetro · ubicación (ruta, query, cabecera, cuerpo o formulario multipart) · tipo · obligatorio ·
    validación de Pydantic.
  - **Response**: el esquema de `data` dentro de `ApiResponse` {`success`, `data`, `message`, `errors`} (campo · tipo ·
    obligatorio), o «no declara esquema de respuesta» si el endpoint no tiene `response_model`.
  - **Códigos de respuesta**: el 2xx, el de validación (el que fija el manejador de `RequestValidationError`), `401` y
    `403` según la seguridad.

Columna **Acceso**:

| Valor | Cuándo |
|---|---|
| Pública | El endpoint no tiene dependencia de sesión, de rol ni de API key |
| Sesión | Depende de `get_current_user` (u otra dependencia de sesión) y de nada más |
| Rol `<roles>` | Una dependencia de rol (`exige_rol(...)`) protege el endpoint |
| API key | Una dependencia `APIKeyHeader`/`APIKeyQuery` protege el endpoint |

Reglas:

- **Solo endpoints implementados**, leídos de la aplicación. Una sección de un PAN sin endpoint es un hallazgo para la
  Fase 2, no una fila.
- **Nunca valores de ejemplo**: ni `example` ni `default` del OpenAPI. Se documentan tipos y validaciones.
- Los campos van en celdas de tabla, no como `campo: valor`: el validador lee `password: x` o `token: x` como un secreto
  asignado.
- Los endpoints transversales (`/health`, `HealthCheck`) entran en «Plataforma y transversales».

---

## Cobertura y vacíos

Los vacíos no se esconden. Durante la Fase 2 se marcan en el punto exacto:

```
[SIN DATO EN REPO: alcance funcional del rol Auditor · preguntar al líder funcional]
```

**Ninguno sobrevive a la entrega**: el validador falla si encuentra uno. O se resuelve preguntando, o se
convierte en una afirmación honesta dentro del informe (*"sin verificación server-side declarada"*), que
es distinto de un marcador olvidado.

---

## Tono

Es un documento operativo que se lee con un caso abierto y un usuario esperando. Frases cortas, voz
activa, presente de indicativo. Nada de `deberá`: eso es lenguaje de requisito. El informe dice lo que el
sistema **hace**.
