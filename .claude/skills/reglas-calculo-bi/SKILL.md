---
name: reglas-calculo-bi
description: Reglas de cálculo de indicadores BI y contrato del endpoint del tablero — métricas aditivas y no aditivas, ratios (SOM, SOP, % cumplimiento), división por cero, crecimientos, YTD e históricos, y qué se calcula en frontend o backend en cada fase. Usar al definir, implementar o revisar cualquier KPI, porcentaje, ratio o agregación jerárquica, en frontend o backend, y al definir el contrato `POST /tablero`.
---

# Reglas de cálculo BI y contrato del tablero

Fuente única de las reglas de cálculo, la partición frontend/backend y el contrato del endpoint del tablero. Las demás skills las aplican y remiten aquí;
no las repiten.

## 1. Tipos de métrica

| Tipo | Se suma | Ejemplo | Regla |
|---|---|---|---|
| **Aditiva** | En cualquier dimensión | Venta real, presupuesto | `SUM` directo |
| **Semiaditiva** | En algunas dimensiones, no en el tiempo | Stock, inventario | En el tiempo se toma el último valor o el promedio, nunca la suma |
| **No aditiva** | Nunca | % cumplimiento, crecimiento, SOM, SOP | Se recalcula desde sus componentes aditivos (sección 2) |

## 2. Ratios y porcentajes

- **Nunca se suman ni se promedian.** El ratio de un nivel es `SUM(numeradores) / SUM(denominadores)` de ese nivel: el SOM de una línea no es el promedio del SOM de sus marcas.
- **Quien agrega, recalcula.** Si el backend entrega cada nivel de la jerarquía ya agregado, entrega el ratio calculado en cada nivel. Si el frontend agrega niveles por su cuenta,
  el backend le entrega numerador y denominador (en series, `numeradores[]` y `denominadores[]`) y el frontend recalcula.
- **Denominador cero → `0`**, no excepción. Si una `RN` pide que se vea «—» (un porcentaje sobre cero que no informa nada), el campo es
  `number | null`, el backend envía `null` y el frontend muestra «—»:

```
safePct(num, den)              = den == 0 ? 0 : num / den * 100
safeCrecimiento(actual, base)  = base == 0 ? 0 : (actual / base - 1) * 100
```

- El redondeo (p. ej. a 1 decimal) se aplica solo al valor final que se envía, nunca a un intermedio que se vuelve a agregar.

## 3. Tiempo

- El período es un entero `AAAAMM`. El modelo necesita `DimPeriodo` (o columnas equivalentes) con `Anio` y `Mes` separados.
- **YTD**: de enero al mes de cierre del mismo año.
- **Histórico de N meses**: los N períodos que terminan en el de cierre, en orden cronológico ascendente, con `0` en los meses sin dato.
- **Crecimiento**: por defecto contra el mismo mes del año anterior (`M-12`). Si el requerimiento pide otra comparación (mes anterior `M-1`, YTD contra YTD
  del año anterior, etc.), se usa esa; el contrato declara siempre cuál aplica a cada crecimiento.

## 4. Partición frontend/backend por fase

| Fase | Backend | Frontend |
|---|---|---|
| **MOCK** | Guarda la base plana (sintética o real en local) en Parquet y entrega filas crudas | Calcula todo en el navegador, con estas mismas reglas |
| **Prototipo (Branch B)** | — | `mockData.ts` trae los valores ya calculados, con la forma exacta del contrato |
| **DESA / OPT** | Todo lo que itera datos: sumas, ratios, YTD, históricos, crecimientos, opciones de filtro | Presentación (formato de número, color de semáforo con los umbrales del contrato, orden de tabla) y la re-agregación de ratios de la sección 2 si agrega niveles |

Los cálculos del navegador de la fase MOCK son temporales: en DESA migran al backend y el frontend solo hace fetch y render.

## 5. Contrato del endpoint del tablero

Es el contrato por defecto. Cuando una `RN` del `PAN` pide otra cosa, manda la `RN` y el `CONTRATO_BACKEND.md` anota la diferencia.

Un tablero se expone como `POST /api/[Modulo]/tablero` (router con `prefix="/[Modulo]"`), con el body tipado en Pydantic:

```json
{
  "periodo": 202604,
  "filtros": { "canal": ["COMERCIAL"], "linea": [], "marca": [] }
}
```

- `periodo` opcional: sin él se usa el período de cierre.
- `filtros`: una lista por dimensión. OR entre los valores de una dimensión, AND entre dimensiones; lista vacía = sin filtrar.
- La respuesta es `ApiResponse[TableroResponse]`. Los modelos Pydantic llevan el mismo nombre y los mismos campos (camelCase) que los tipos TypeScript del contrato (`TableroResponse`, `FiltrosTablero`), sin traducción en el frontend.
- Una dimensión que no está en `FiltrosTablero` responde 400.
- Las opciones de filtro viajan en la misma respuesta, no en un segundo request. Si la pantalla las necesita antes de la primera
  consulta (porque sin elegir algo no se consulta), van en `GET /api/[Modulo]/opciones`.
