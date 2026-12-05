---
name: workitems-ado
description: Lleva la especificación a Azure DevOps — un Feature por cada MOD y cada PAN, una User Story por cada sección de un PAN (sus CA como criterios de aceptación) y por cada IND (sus CV) — bajo el Epic del producto, y escribe los IDs de vuelta en especificaciones/. Por MCP lee los Work Items existentes, propone un diff (crear, actualizar, sin cambio) y solo escribe en ADO con autorización explícita; sin MCP, deja un handoff en Markdown para cargar a mano. Opcional por proyecto (especificaciones/README.md → ado.modo). Usar cuando se pida "crear los work items", "sincronizar con ADO", "subir al backlog", "actualizar las features", o cuando un PAN o MOD nuevo o cambiado tiene `ado: pendiente`. No crea Tasks, no cierra ni borra Work Items y no cambia estados.
---

# Work Items de ADO desde la especificación

El repositorio manda: la especificación dice qué hay y ADO lo refleja para planear. Este skill nunca escribe en la especificación
otra cosa que los IDs de los Work Items, y nunca escribe en ADO sin autorización explícita.

## Mapeo

| Especificación | Work Item | Título | Descripción | Criterios de aceptación |
|---|---|---|---|---|
| El producto | **Epic**, ya existe | — | — | — |
| `MOD` | **Feature** bajo el Epic | `MOD-01 · Nombre` | Viabilidad del modelo, jerarquías y sus `RN` | — |
| `PAN` | **Feature** bajo el Epic | `PAN-01 · Nombre` | Objetivo, quién lo usa, fuera de alcance, tipo, ruta, roles, modelo y `RN` | — |
| Sección de un `PAN` | **User Story** bajo el Feature del `PAN` | `PAN-01 · Título de la sección` | Sus campos (qué ve, filtros, si falla…) y sus `RN` | Sus `CA` |
| `IND` | **User Story** bajo el Feature del `MOD` | `IND-01 · Nombre` | Definición, fórmula, umbrales, cómo leerlo… | Sus `CV` |
| — | **Task** | La crea el equipo | — | — |

El título de una sección no lleva el número `S1`: sale de la posición y cambia si se inserta otra antes. Lo que ata la sección con
su User Story es la línea `**ADO:**` de la sección.

Dónde queda cada ID en la especificación:
- `PAN` y `MOD`: `ado:` del frontmatter.
- Sección: una línea `**ADO:** 1234` debajo de `**Captura:**`.
- `IND`: una línea `**ADO:** 1234` después de su último campo, antes de sus `CV`.

## Modos

`especificaciones/README.md → ado.modo`:

| Modo | Qué hace |
|---|---|
| `ninguno` | Nada. Dile al usuario cómo activarlo (modo, proyecto, Area Path y Epic en el README) y detente |
| `mcp` | Lee ADO por MCP, propone el diff y, con autorización, lo aplica. Si el MCP de Azure DevOps no está conectado en la sesión, dilo y sigue como `handoff` |
| `handoff` | Deja `temp/workitems-ado/handoff.md` para cargar a mano. Cuando el usuario devuelve los IDs, los escribes en la especificación |

Si el `AGENTS.md` del proyecto prohíbe a la IA tocar ADO, el modo es `handoff` o `ninguno` aunque el README diga otra cosa.

## Flujo

```
- [ ] 0. Configuración   README → ado. Epic `pendiente` → pregunta si ya existe: si existe, anota su ID en ado.epic (Edit);
                         si no, (mcp) crearlo es la primera línea del diff y (handoff) el primer paso de handoff.md. Nunca inventes un ID
- [ ] 1. Propuesta       validar_especificaciones.py sin errores · scripts/workitems_ado.py
- [ ] 2. Leer ADO        (mcp) Epic → Features → User Stories en temp/workitems-ado/actuales.json · workitems_ado.py --actuales
- [ ] 3. Diff            preséntalo ── STOP: autorización explícita del usuario ──
- [ ] 4. Aplicar         (mcp) crear y actualizar en ADO · (handoff) el usuario carga handoff.md y devuelve los IDs
- [ ] 5. IDs de vuelta   en la especificación con Edit · validar_especificaciones.py
- [ ] 6. Informar        qué se creó, actualizó, falló y qué queda para el responsable
```

Comandos desde la raíz del repositorio, con el `.venv` del API activado:

```bash
python scripts/validar_especificaciones.py
python scripts/workitems_ado.py [--actuales temp/workitems-ado/actuales.json]
```

`workitems_ado.py` deja en `temp/workitems-ado/` (no se versiona):
- `propuesta.json`: cada Work Item con `clave` única (`PAN-01`, `PAN-01#Filtros`, `IND-02`), `tipo`, `titulo`, `padre` (`EPIC` o la
  clave del Feature), `id` (el de la especificación o
  `null`), `descripcion` y `criterios` en HTML, y `escribir_id_en`;
- `handoff.md`: el mismo árbol en Markdown, con dónde anotar cada ID;
- `diff.json`, con `--actuales`: `crear`, `actualizar` (por campo: actual, propuesto y `se_perderia`), `sin_cambio`, `retirados` y
  `sin_correspondencia`.

**Paso 2 (mcp).** Lee el Epic con sus relaciones, luego cada Feature hijo con las suyas, y luego sus User Stories en lote. Escribe
`actuales.json` como `[{id, tipo, titulo, estado, descripcion, criterios}]` con `System.WorkItemType`, `System.Title`,
`System.State`, `System.Description` y `Microsoft.VSTS.Common.AcceptanceCriteria`. Leer no requiere autorización.

**Paso 3.** Presenta el diff en una sola pasada:

```
Work Items de <proyecto> · Epic <id>
  Crear        N  (Features: …; User Stories: …)
  Actualizar   N  #id título — campos que cambian
  Sin cambio   N
  Retirados    N  #id título — los cierra el responsable
  Sin correspondencia  N  #id título — en ADO bajo el Epic, sin PAN, MOD, sección ni IND
¿Autorizas aplicar estos cambios en ADO? (Sí / No / Modificar)
```

Si un campo trae `se_perderia`, muéstralo textual: es contenido que alguien escribió en ADO y la especificación no tiene. Propón
llevarlo a la especificación (es trabajo de `especificacion-funcional`) o dejarlo fuera de este diff; no lo sobrescribas sin que el
usuario lo diga. Una autorización cubre ese diff, no los siguientes.

**Paso 4 (mcp).** Primero los Features (padre: el Epic; `System.AreaPath` del README), después las User Stories (padre: el Feature
recién creado o existente). Actualiza solo `System.Title`, `System.Description` y `Microsoft.VSTS.Common.AcceptanceCriteria`, con los
valores de `propuesta.json`. Si una operación falla, sigue con las demás y repórtala.

**Paso 5.** Cada ID va donde dice `escribir_id_en`, con Edit. Después corre el validador.

## Reglas

- **Leer antes de escribir, proponer antes de aplicar.** Nunca escribas en ADO sin la autorización explícita de ese diff.
- **Nunca** borres ni cierres Work Items, cambies su estado, iteración, asignación o padre, ni toques Tasks. Un `PAN`, `MOD` o `IND`
  retirado y un Work Item sin correspondencia se informan para que el responsable decida.
- **No inventes IDs.** Lo que la especificación dice `pendiente` sigue `pendiente` hasta que ADO dé el ID.
- Si la búsqueda en ADO es ambigua (dos Work Items con el mismo título), pregunta antes de asociar.
- La especificación solo recibe IDs. Si el diff revela que algo de la especificación está mal, corrígelo con
  `especificacion-funcional`.
- El PR a `main` se vincula al Feature de cada `PAN` que cambia.

## Herramientas MCP

Los nombres llevan el prefijo con que esté registrado el servidor de Azure DevOps (p. ej. `mcp_azure-devops-tq_`).

| Herramienta | Para |
|---|---|
| `wit_get_work_item` (`expand: "relations"`) | Leer el Epic y cada Feature con sus hijos |
| `wit_get_work_items_batch_by_ids` | Leer las User Stories en lote |
| `search_workitem` | Encontrar un Work Item por título cuando la especificación no tiene su ID |
| `wit_add_child_work_items` | Crear Features bajo el Epic y User Stories bajo su Feature |
| `wit_update_work_item` · `wit_update_work_items_batch` | Actualizar título, descripción y criterios |

## Integración con otros skills

```
especificacion-funcional ── validar_especificaciones.py ──► especificaciones/
        ▼
workitems-ado: workitems_ado.py → (mcp) leer ADO → diff ── STOP ── → aplicar → IDs de vuelta
        ▼
documentacion-producto: la ficha ADO y la columna ADO del catálogo salen de esos IDs
```
