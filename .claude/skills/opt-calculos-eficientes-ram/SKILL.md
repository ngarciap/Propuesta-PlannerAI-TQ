---
name: opt-calculos-eficientes-ram
description: Skill de FASE OPT que define cómo calcular un tablero BI sobre 1M+ filas en RAM con pandas en menos de 500 ms — máscaras vectorizadas para los filtros, un solo groupby sobre los hechos con observed=True y el mismo armado de la respuesta de FASE DESA (armar_tablero), de modo que DESA y OPT respondan igual. Usar al escribir o acelerar el cálculo que corre sobre el L1 de opt-backend-cache-l1l2, o cuando ese cálculo supera 500 ms.
---

# Cálculos eficientes sobre el L1 en RAM (FASE OPT)

**Entrada:** el L1 de `opt-backend-cache-l1l2` (un `DataFrame` con dimensiones `category`) y el `TableroQueryRequest` del contrato. **Salida:** la respuesta del
tablero, idéntica a la de FASE DESA. Las fórmulas siguen la skill `reglas-calculo-bi`; esta skill solo dice cómo ejecutarlas rápido.

## Principio

En Python, el costo está en cada fila que pasa por el intérprete. Todo lo que toca los hechos se hace con operaciones de columna (pandas/numpy, que corren en C);
los loops de Python solo recorren resultados ya agregados (cientos de filas, no millones).

Medido con 1M filas, 400 marcas en 10 líneas (pandas 3.0, Python 3.12, equipo de desarrollo):

| Operación | Tiempo |
|---|---|
| Un solo número (un filtro y una suma) con un loop de Python sobre una lista de `dict` | 89 ms |
| `calcular_tablero` de abajo, con filtros de canal y línea | 80–95 ms |
| `calcular_tablero` sin filtros (las 400 marcas en la respuesta) | 140–160 ms |
| Un `groupby` de la jerarquía y el período con `observed=False` / `observed=True` | 251 ms / 149 ms |

El loop de Python cuesta lo mismo por un solo número que el tablero completo vectorizado.

## Implementación de referencia

En FASE DESA (skill `viz-backend-query`) SQL Server suma por línea, marca y período, y `armar_tablero` construye la respuesta. En FASE OPT solo cambia
de dónde salen esas sumas: del L1 en RAM. `armar_tablero`, `periodos_tablero`, las fórmulas y los esquemas se quedan como están en `service.py`; la
consulta `sumar_marcas` y el `calcular_tablero` de DESA se reemplazan por:

```python
# modules/[modulo]/service.py
def filtrar(facts: pd.DataFrame, query: TableroQueryRequest) -> pd.DataFrame:
    mascara = facts["id_metrica"] == ID_VENTA
    for dimension, valores in query.filtros.model_dump().items():
        if valores:
            mascara &= facts[dimension].isin(valores)
    return facts[mascara]


def calcular_tablero(l1: DatosL1, query: TableroQueryRequest) -> dict[str, Any]:
    cierre = query.periodo or l1.metadata["periodo_cierre"]
    f = filtrar(l1.facts, query)
    sumas = (
        f[f["periodo"].isin(periodos_tablero(cierre))]
        .groupby(["linea", "marca", "periodo"], observed=True)[VALORES].sum()
        .reset_index()
    )
    return armar_tablero(sumas, cierre, l1.metadata["opciones"])
```

`DatosL1` viene de `common.cache_tablero`. Verificado contra SQL Server con 1M filas: para los mismos filtros, la respuesta de DESA y la de OPT
coinciden.

## Patrones

1. **Filtros = una máscara booleana.** Un `isin` por dimensión con valores, combinados con `&`; lista vacía = sin filtrar. Sobre una columna `category`, `isin`
   compara códigos enteros. Se indexa el `DataFrame` una sola vez con la máscara final.
2. **Un solo `groupby` sobre los hechos.** Todas las columnas de valor y todos los períodos que necesita el tablero (cierre, comparación, histórico, YTD) se
   agrupan a la vez; `armar_tablero` los separa con `unstack`.
3. **`observed=True` siempre** al agrupar dimensiones `category`. Con `observed=False` pandas genera todas las combinaciones posibles de categorías (líneas ×
   marcas × períodos), la mayoría vacías.
4. **Bottom-up.** Solo el nivel más bajo se agrupa sobre los hechos; cada nivel superior suma las columnas aditivas del nivel inferior dentro de
   `armar_tablero`, sobre cientos de filas.
5. **Ratios después de sumar.** `con_ratios` se aplica a cada nivel ya agregado: nunca se suman ni se promedian porcentajes (`reglas-calculo-bi`, sección 2).
6. **División segura vectorizada.** `np.divide(..., where=d != 0)` en vez de condicionales por fila.
7. **Loops de Python solo para armar la respuesta**, sobre los niveles ya agregados.

**Métricas con reglas de filtro propias** (p. ej. las de mercado ignoran el filtro de canal): se excluyen de esa condición dentro de la misma máscara.

```python
METRICAS_MERCADO = [5, 6]

if query.filtros.canal:
    mascara &= facts["canal"].isin(query.filtros.canal) | facts["id_metrica"].isin(METRICAS_MERCADO)
```

## Anti-patrones

| No usar | Por qué | En su lugar |
|---|---|---|
| `for f in facts`, `iterrows`, `itertuples` o `apply(axis=1)` sobre los hechos | Cada fila pasa por el intérprete | Máscaras y `groupby` |
| Un `groupby` por métrica, por período o por nodo de la jerarquía | Recorre los hechos una vez por cada uno | Un `groupby` con todas las columnas y `unstack` |
| `observed=False` (el valor por defecto en versiones anteriores de pandas) | Producto cartesiano de categorías | `observed=True` |
| `df[df.a == x][df.b == y]` encadenado | Copia el `DataFrame` en cada paso | Una máscara combinada |
| Dimensiones como `object` (texto) | Más RAM y comparaciones de texto | `category` desde la carga (`opt-backend-cache-l1l2`) |
| `to_dict("records")` sobre los hechos | Materializa millones de objetos | Solo sobre niveles agregados |
| `mascara = serie.to_numpy()` y luego `mascara &= ...` | Con copy-on-write (pandas 3) el arreglo es de solo lectura: `ValueError` | Combinar `Series` booleanas (`mascara &= serie`) |

## Verificación

- [ ] Ningún loop de Python recorre los hechos; los loops solo recorren niveles agregados
- [ ] Todos los `groupby` sobre dimensiones usan `observed=True`
- [ ] `armar_tablero` es el de FASE DESA, sin cambios
- [ ] El cálculo se mide con el volumen real del L1 (`time.perf_counter()` alrededor de `calcular_tablero`) y queda por debajo de 500 ms
- [ ] Para los mismos filtros, la respuesta coincide con la de FASE DESA (`viz-backend-query`): los `CV` de muestra y de regresión de
      cada `IND` pasan sobre el L1
