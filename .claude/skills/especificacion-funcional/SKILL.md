---
name: especificacion-funcional
description: Crea y mantiene la especificación funcional del producto en especificaciones/ — un guion en lenguaje de negocio por pantalla o proceso (PAN), el modelo con sus indicadores (MOD, IND) y casos de verificación de cifras (CV), reglas (RN), integraciones (INT) y criterios de aceptación (CA) — y la valida con scripts/validar_especificaciones.py. Usar al iniciar cualquier tablero, proceso o funcionalidad, antes del MOCK; al cambiar una regla, un indicador o una pantalla; y cuando el validador falla.
---

# Especificación funcional

La especificación dice qué ve y qué hace el usuario, en sus palabras, y lo que hay que verificar. Lo técnico vive en el código y en los
documentos de cada módulo (`CONTRATO_BACKEND.md`, `VERIFICACION_CALCULOS.md`), que citan estos IDs.

El ejemplo completo está en [ejemplo/especificaciones/](ejemplo/especificaciones/): un modelo con tres indicadores, un tablero, un proceso
de cargue, reglas generales e integraciones. Un archivo nuevo empieza copiando el del ejemplo que más se le parece.

```
especificaciones/
├── README.md               configuración (ADO, datos) y glosario
├── MOD-01-<modelo>.md      modelo: origen, granularidad, jerarquías, seguridad de fila; IND con sus CV
├── PAN-01-<pantalla>.md    pantalla o proceso: secciones con Qué ve / Qué puede hacer, RN y CA
├── reglas-generales.md     RN que aplican a varias pantallas, incluidas las [técnica]
├── integraciones.md        INT
└── especificaciones.json   lo genera el validador; no se versiona
```

## IDs

| ID | Qué es | Va en |
|---|---|---|
| `MOD-NN` | Modelo de datos | Frontmatter de `MOD-NN-*.md` |
| `PAN-NN` | Pantalla o proceso; `tipo`: `tablero`, `proceso` o `configuracion` | Frontmatter de `PAN-NN-*.md` |
| `IND-NN` | Indicador | `### IND-NN Nombre` en el `MOD` |
| `INT-NN` | Integración, `automática` o `manual` | `### INT-NN Nombre` en `integraciones.md` |
| `RN-NN` | Regla, con estado 🟩 confirmada · 🟨 por validar o supuesto · ❓ abierta | `- **RN-NN** 🟩 …` en el `PAN`, el `MOD` o `reglas-generales.md` |
| `CA-NN-MM` | Criterio de aceptación del `PAN-NN` | `- **CA-NN-MM** insumo → resultado` en su sección |
| `CV-NN-MM` | Caso de verificación de cifra del `IND-NN`: `(muestra)`, `(regresión)` o `(conciliación)` | Bajo su `IND` |

- Los números son globales por tipo, de dos dígitos o más: hay una sola `RN-12` en toda la carpeta, esté en el `PAN`, en el `MOD` o en
  `reglas-generales.md`. **Nunca se renumeran ni se reutilizan.**
- Un ID que ya no aplica queda como `- **CA-01-08** retirado → CA-01-09` (o solo `retirado`), sin su texto anterior: git guarda la
  historia. Un `PAN` o `MOD` completo se retira con `estado: retirado`.
- Una `RN` cabe en una o dos líneas. Si la decisión no es obvia, lleva un *porque* breve (`— porque 0 % se lee como incumplimiento`).
- Una pregunta pendiente al negocio es una `RN` en ❓. Un supuesto es una `RN` en 🟨.
- Las reglas de rendimiento, seguridad o auditoría llevan `[técnica]` y van en `reglas-generales.md`.
- Un `CA` o `CV` declara el insumo y el resultado con cifras o textos literales: `Archivo sin la columna «Marca» → «El archivo no tiene…»`.
  El insumo común de una sección se escribe una vez en `**Insumo:**`.

## Qué lleva cada archivo

**`PAN`.** El frontmatter lleva estos campos:

| Campo | Contenido |
|---|---|
| `id`, `nombre`, `tipo` | Identificación de la pantalla |
| `ruta` | Admite query o ancla (`/tablero?carga=1`) |
| `roles` | Quién puede verla. En `borrador` puede ser un supuesto; se confirma en la Viabilidad |
| `modelo` | El `MOD` que usa |
| `codigo` | Carpetas del módulo, sin líneas. Se fija al crear el módulo del MOCK |
| `estado`, `ado` | Ciclo de vida y Work Item |

Después vienen `**Objetivo:**`, `**Fuera de alcance:**` y `**Quién lo usa:**`. Cada `## sección` es una parte de la pantalla, con:

| Campo | Contenido |
|---|---|
| `**Qué ve:**` | Siempre |
| `**Qué puede hacer:**` | En un proceso, pasos numerados |
| `**Filtros:**` | Atributo, selección simple o múltiple, **valor predeterminado**, a qué afecta |
| `**Indicadores:**` | Los `IND` que muestra y en qué visual (gráfica o tabla) |
| `**Escribe:**`, `**Dispara:**` y `**Si falla:**` | En procesos. "Si falla" lista cada rechazo y si deja rastro o no |
| `**Captura:**` | El `data-testid` del contenedor de la sección: `<módulo>-<sección>`, con el nombre de la carpeta del módulo en `codigo` (`ventas-resumen`). Lo usan el E2E, el Centro de Ayuda y los videos |
| `**ADO:**` | El ID de su User Story, si el proyecto usa ADO (lo escribe `workitems-ado`) |
| Sus `RN`, `**Insumo:**` y sus `CA` | Las reglas y los criterios de esa parte |

Al final van `## Lo que no hace` y `## Historial`.

**`MOD`.** Lleva:
- `**Objetivo:**`, `**Fuera de alcance:**` y `**Cómo se hace hoy:**`, con el reporte de referencia, de donde sale la conciliación, y su
  estructura: filas o renglones con sus niveles, columnas y bloques. Sin ella no se puede generar un MOCK verosímil;
- `**Granularidad:**`, `**Volumen:**`, `**Origen:**` (las `INT`), `**Frecuencia:**` y `**Seguridad de fila:**`;
- `**Jerarquías:**`; si hay varias que deben coincidir, la regla es una `RN`;
- `**Modelo físico:**`, desde DESA: el enlace al documento que deja `modelo-analitico`. El validador lo exige en `operativo`;
- `## Indicadores`, `## Lo que no hace` y `## Historial`.

Cada `IND` tiene estos campos:

| Campo | Contenido |
|---|---|
| Definición | Qué mide, en palabras del negocio |
| Fórmula, o Regla externa | Regla externa cuando el tablero solo cuenta lo que otro sistema calcula; cita la fuente |
| Tipo | Simple, compuesto o derivado; aditivo o no |
| Comparación y Formato | Período contra el que se compara y cómo se muestra |
| Objetivo | Meta y sentido de mejora |
| Umbrales | Cortes y colores |
| Frecuencia | Cada cuánto se revisa |
| Responsable y Acción ante el desvío | Quién ejecuta y quién verifica, y qué hacer si se desvía. **Roles, nunca nombres de personas** |
| Cómo leerlo | La explicación para el usuario |
| ADO | El ID de su User Story, si el proyecto usa ADO (lo escribe `workitems-ado`) |
| Sus `CV` | Casos de verificación de cifra |

**Tableros de matriz** (un estado de resultados: renglones con fórmulas, por bloques de escenario y período). El árbol de renglones es
estructura del `MOD`, no un `IND` por renglón. Son `IND` las columnas que se calculan (Var %, % sobre la venta) y los renglones con
regla propia que el negocio revisa o concilia: un renglón que se concilia contra el DWH (Costo Directo Neto) es un `IND` con
`Regla externa: renglón «…» del DWH`, y su `CV` de conciliación cuelga de él.

**`CV`, tres clases:**
- **Muestra:** datos sintéticos y unos filtros dan un valor calculado a mano. Corre en Vitest (MOCK) y en pytest (DESA y OPT). Los
  datos de demo de `scripts/datos_demo.py` se generan con las columnas y jerarquías del `MOD`.
- **Regresión:** captura de todas las cifras sobre los datos sintéticos, tomada antes de migrar u optimizar; debe seguir coincidiendo.
  No reemplaza a la muestra: la captura prueba que nada cambió, la muestra prueba que estaba bien.
- **Conciliación:** contra el reporte de referencia del negocio, con tolerancia. Corre como integración (`pytest -m integracion`).
  La cifra de referencia es real y no se versiona: el `CV` dice el corte (país, escenario, período, moneda), de dónde se toma el valor
  al correr la prueba y la tolerancia (`± 0,001 %`).

**`INT`.** Lleva Tipo (`automática` o `manual`), Qué hace, Cuándo y Si falla. Una integración manual dice además quién prepara el insumo
y qué pasos hace a mano. Mientras no se sepa cómo llega, `Tipo: pendiente`: el validador lo advierte, y se define antes de que un `PAN`
que la usa pase a `desa`.

**`README.md`.** El frontmatter configura ADO (`ado.modo`: `mcp`, `handoff` o `ninguno`; proyecto, Area Path y Epic; la
sincronización la hace el skill `workitems-ado`) y los datos:
- `datos.extensiones`: qué se considera archivo de datos;
- `datos.sinteticos`: carpetas donde se permiten. Si no se declara, son `tests/` del API y del WEB.

El cuerpo lleva la tabla de archivos, que se actualiza al crear uno, y el glosario, que alimenta el Centro de Ayuda y recibe cada
término nuevo del negocio. El glosario también fija los nombres que se escriben siempre completos («PyG Histórico», nunca «PyG»).

## Lo que no va

- *Statement* "El sistema deberá…", Actor, Precondición y Postcondición. Una postcondición que es un invariante útil se escribe como `RN`.
- Endpoints, tablas y columnas: los extrae del código la documentación de producto.
- `archivo:línea` hacia el código: basta `codigo:` en el frontmatter.
- Historia en línea de lo sustituido, verificación o estado por regla.
- De ADO, solo el ID del Work Item: estado, iteración, asignación y esfuerzo viven en ADO.
- Nombres de personas o datos reales de clientes y empleados. Los insumos de `CA` y `CV` son sintéticos.

## Estados y preguntas

Un `PAN` o `MOD` avanza `borrador → mock → desa → operativo`. El validador exige lo de cada fase para pasar a la siguiente.
`validar_especificaciones.py --para desa` lista lo que le falta a cada uno sin cambiar su estado; esos hallazgos salen como
«pendiente» y no hacen fallar.

En `borrador` basta el frontmatter y el `**Objetivo:**`; lo que aún no se sabe va como `RN` en ❓. Un `PAN` en `mock` puede no tener
secciones todavía: las completa el MOCK.

| Para pasar a | Fase | Se pregunta al usuario, en sus palabras | Va en | El validador exige |
|---|---|---|---|---|
| `mock` | **Viabilidad** | ¿Qué pregunta responde o qué tarea resuelve? ¿Qué queda fuera? ¿Quién lo usa y con qué frecuencia? En procesos: ¿qué se escribe y cada cuánto? | `PAN` | Objetivo, Fuera de alcance, Quién lo usa |
| | | ¿Cómo se hace hoy, contra qué reporte se compara y qué estructura tiene? ¿Con qué nivel de detalle? ¿Cuánto volumen? ¿De dónde llegan los datos y cada cuánto? ¿Todos ven todo o se restringe por fila? | `MOD` | Objetivo, Fuera de alcance, Cómo se hace hoy, Granularidad, Volumen, Origen, Frecuencia, Seguridad de fila |
| | | ¿Quién prepara el insumo y qué pasos hace a mano? | `INT` | Tipo |
| | | Términos del negocio y nombres que se escriben completos | `README.md` (glosario) | — |
| `desa` | **Análisis**, validado con el MOCK | Por sección: qué ve, qué puede hacer, filtros con su valor predeterminado, qué pasa si falla. Por `IND`: fórmula o regla externa, umbrales, objetivo, cómo leerlo y un `CV` de muestra calculado a mano. Todas las `RN` sin ❓. Los `CA` | `PAN` y `MOD` | Secciones con Qué ve y Captura; Si falla donde se escribe; `CA`; `IND` con fórmula y `CV` de muestra; sin `RN` ❓ |
| `operativo` | **Diseño** | Un `CV` de conciliación por `IND`. Modelo, partición y optimización en los documentos técnicos del módulo | `MOD` | `CV` de conciliación; trazabilidad sin faltas |

Las preguntas se hacen pocas a la vez y se escriben como `RN` en ❓ mientras no tengan respuesta. Con `RN` ❓ abiertas que cambian lo
que se construye, se pregunta antes de construir el MOCK, no después.

## Validar

```bash
python scripts/validar_especificaciones.py               # con el .venv del API activado
python scripts/validar_especificaciones.py --para desa   # qué falta para pasar a desa
```

Revisa formato y unicidad de los IDs, los IDs que desaparecieron frente a `main` (`--base` para otra rama), la completitud por estado,
los `CV` de cada `IND` y los `CA` sin `→`. También revisa que no haya datos versionados fuera de `datos.sinteticos`. Desde `desa`, revisa
además que:
- la ruta esté en `App.tsx` o `menuItems.tsx`;
- `codigo` exista;
- cada `Captura` sea un `data-testid`;
- cada `IND` se cite en el código;
- cada `CA` y `CV` se cite en una prueba.

En `desa` esas faltas de trazabilidad son advertencias; en `operativo` son errores.

Escribe `especificaciones/especificaciones.json`, que leen la documentación de producto, el Centro de Ayuda y los videos. Termina con
código 1 si hay errores.

## Gobierno

- Cada archivo cierra con su tabla de historial: versión, fecha, cambio, justificación, PR o ADO, y el **rol** que aprobó. Una ronda
  de respuestas del negocio es una fila: las `RN` que cambiaron de estado y el rol que respondió en «Aprobó».
- Cambiar un `IND` operativo exige, en el mismo PR, la fila de historial y el `CV` actualizado.
- Un `PAN` de más de 300 líneas se divide en dos pantallas.
