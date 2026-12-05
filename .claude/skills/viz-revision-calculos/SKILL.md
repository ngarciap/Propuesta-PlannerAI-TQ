---
name: viz-revision-calculos
description: "Audita los cálculos del MOCK contra los IND del MOD, fija cada fórmula y su CV de muestra en especificaciones/, verifica que el modelo ER los soporte y produce el contrato con el backend (tipos TS + CONTRATO_BACKEND.md) citando PAN, IND y RN; en pantallas que escriben, el contrato tiene un servicio por acción. Usar cuando el MOCK está validado con el negocio, antes de pasar el PAN y el MOD a desa."
---

# Revisión de cálculos y contrato con el backend

**Prerrequisito:** el MOCK construido (`viz-mock-frontend`) y validado con el usuario, y sus `PAN` y `MOD` en estado `mock` (skill
`especificacion-funcional`).

Al terminar, los `IND` tienen fórmula y `CV` de muestra, el ER soporta todos los cálculos y el backend tiene un contrato que respetar. Es
el momento barato de cambiar el ER: después de implementar el backend cuesta migraciones, consultas y pruebas.

## Entrada y salida

| Entrada | Salida |
|---|---|
| Módulo MOCK (`src/modules/[modulo]/`) | `IND` del `MOD` con fórmula, tipo, aditividad y `CV` de muestra |
| `PAN` y `MOD` en `mock` | `types/[modulo].types.ts` definitivo, con el `IND` de cada campo calculado |
| | `src/modules/[modulo]/CONTRATO_BACKEND.md`, con el ER v1 en Mermaid |

## 1. Auditar cada campo calculado

De `types/` y `components/` del MOCK, cada número, porcentaje, color o acumulado visible va a la tabla, que queda en la sección
Cálculos de `CONTRATO_BACKEND.md`. Cada fila corresponde a un `IND` del `MOD`; si no existe, se crea con el usuario antes de seguir. En
un tablero de matriz, los renglones son estructura del `MOD` y no van fila por fila (skill `especificacion-funcional`).

| Campo | IND | Fórmula | Fuente (tabla.campo) | Calculado en | Estado |
|-------|-----|---------|----------------------|--------------|--------|
| `real` | IND-01 | Suma de venta neta del período | `FactVentas.VentaNeta` | Backend | ✅ Directo |
| `cumplPct` | IND-02 | `safePct(real, presupuesto)` | Calculado | Backend | ✅ Calculable |
| `crecimientoPct` | IND-01 (comparación) | `safeCrecimiento(real, real de M-12)` | Requiere el período de comparación | Backend | ⚠️ Requiere ajuste |
| `mesesInventario` | IND-05 | `stock / promedio_ventas_3m` | `FactInventario` | Backend | ❌ ER incompleto |

Estados:
- ✅ **Directo**: el campo existe tal cual en la base.
- ✅ **Calculable**: se calcula con los datos del ER actual.
- ⚠️ **Requiere ajuste**: necesita un join, un período de comparación o lógica adicional.
- ❌ **ER incompleto**: el dato fuente no existe y el ER debe cambiar.

Para cada ratio, crecimiento e histórico se aplica [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md):
- el numerador y el denominador aditivos de cada ratio, y quién agrega cada nivel (sección 2);
- el período de comparación de cada crecimiento, que por defecto es `M-12` (sección 3);
- la partición de la fase DESA (sección 4).

## 2. Fijar los IND y sus CV de muestra

En el `MOD`, cada `IND` auditado queda con:
- `**Fórmula:**`, o `**Regla externa:**` cuando el tablero solo cuenta lo que otro sistema calcula;
- `**Tipo:**` (simple, compuesto o derivado; aditivo o no), `**Comparación:**` y `**Formato:**`.

Cada `IND` recibe al menos un `CV` de **muestra**: un insumo sintético pequeño y el resultado calculado a mano. Para un ratio no aditivo,
la muestra incluye dos niveles, para que se vea que el total no es el promedio:

```markdown
- **CV-02-01** (muestra) Marca A con venta 850 y presupuesto 1.000, marca B con 300 y 200 → A 85,0 %, B 150,0 % y la línea 1.150 ÷ 1.200 = 95,8 %, no el promedio 117,5 %.
```

Si el usuario tiene el reporte de referencia, se agrega desde ya el `CV` de **conciliación**, que se exige para `operativo`. Los insumos
nunca son cifras reales de clientes ni de empleados.

## 3. ER v1

Con la columna Fuente de la auditoría se dibuja el ER v1 en Mermaid (hechos, dimensiones, claves y granularidad) dentro de
`CONTRATO_BACKEND.md`. Es la primera versión del modelo: `modelo-analitico` la vuelve física en DESA. Para cada ⚠️ o ❌, ver qué falta:
una tabla, un campo, una dimensión con la granularidad necesaria o un hecho adicional.

| Situación | Ajuste |
|-----------|--------|
| N meses de histórico | `DimPeriodo` con granularidad mensual |
| Dato del año anterior | Relación con el período anterior en la consulta, no en el ER |
| Dato de otra fuente | Nueva entidad de hechos e `INT` en la especificación |
| Ratio no aditivo | Numerador y denominador en la respuesta |
| Jerarquía distinta a la esperada | Revisar las dimensiones y la sección Jerarquías del `MOD` |

En DESA, `modelo-analitico` parte de este ER v1; el `**Modelo físico:**` del `MOD` enlaza el documento que deja.

## 4. Tipos TS definitivos

Cada campo calculado cita su `IND` y dice quién lo calcula:

```typescript
export interface MetricasMes {
    /** IND-01 */
    real: number;
    presupuesto: number;
    /** IND-02 @backend-calculated */
    cumplPct: number;
    /** IND-01 @backend-calculated contra M-12 */
    crecimientoPct: number;
}

export interface IndicadorMercado {
    meses: EntradaHistorico[];
    /** IND-04 @frontend-aggregated SUM(numeradores) / SUM(denominadores), nunca el promedio */
    numeradores?: EntradaHistorico[];
    denominadores?: EntradaHistorico[];
}
```

`mockData.ts` se actualiza para coincidir 100 % con el tipo definitivo.

## 5. CONTRATO_BACKEND.md

En `src/modules/[modulo]/CONTRATO_BACKEND.md`. Cita los IDs; no repite las definiciones de negocio, que están en la especificación.

**Tablero.**

```markdown
# Contrato — PAN-01 Tablero de ventas (MOD-01)

## Endpoint
POST /api/[Modulo]/tablero — body y semántica de filtros según la sección 5 de reglas-calculo-bi.

## Filtros
Los de la sección Filtros del PAN-01, con sus nombres de campo: periodo, canal[], linea[], marca[].

## Respuesta
[Tipo TableroResponse con valores de ejemplo]

## Cálculos
| Campo | IND | Regla | Redondeo |
|---|---|---|---|
| cumplPct | IND-02 | safePct(real, presupuesto); RN-03 si no hay presupuesto | 1 decimal |

## ER
[Mermaid del ER final]
```

**Proceso o configuración.** Una pantalla que escribe tiene un servicio por acción de la pantalla, en lugar de un único `/tablero`:

| Acción del PAN | Endpoint | Valida (RN) | Escribe | Errores (Si falla) |
|---|---|---|---|---|
| Revisar el archivo | `POST /api/Presupuesto/revisar` | RN-06 | — | Columnas distintas: 400 |
| Confirmar | `POST /api/Presupuesto/confirmar` | RN-06, RN-07 | Presupuesto e historial | — |

## 6. Cierre

- [ ] Cada campo calculado del tipo TS cita su `IND`
- [ ] Cada `IND` del `MOD` tiene fórmula o regla externa y al menos un `CV` de muestra
- [ ] No quedan ❌ en la auditoría; el ER soporta todos los cálculos
- [ ] Cada ratio no aditivo identifica sus componentes y quién agrega cada nivel
- [ ] Cada crecimiento declara su período de comparación
- [ ] `CONTRATO_BACKEND.md` cita `PAN`, `IND` y `RN`; en procesos, un servicio por acción
- [ ] Los cálculos del navegador (y `mockData.ts`, si fue un prototipo de Branch B) coinciden con los tipos definitivos
- [ ] Las `RN` del `PAN` y del `MOD` quedaron sin ❓, y `scripts/validar_especificaciones.py` pasa con el `PAN` y el `MOD` en `desa`
  (`--para desa` lista lo que falta antes de cambiar el estado)

Si una respuesta del negocio en esta revisión contradice el MOCK ya validado, no se corrige el MOCK: la `RN` cambia, se agrega el `CA`
que la verifica, y el contrato anota la diferencia para que DESA la implemente.

Siguiente: `viz-documentacion-calculos` y luego `viz-backend-query`.
