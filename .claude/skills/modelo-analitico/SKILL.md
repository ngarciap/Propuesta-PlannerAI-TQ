---
name: modelo-analitico
description: Skill para el ISI que diseña el modelo de datos analítico (Fact + Dim + jerarquías) optimizado para rendimiento de lectura y renderizado, como alternativa al modelo CRUD cuando el proyecto es de visualización BI. Usar cuando el módulo requiere un datamart (tablas Fact + Dim) en lugar de un modelo transaccional estándar.
---

# Modelo de Datos Analítico (ISI — Proyectos BI)

Este skill guía al ISI para diseñar el **modelo de datos analítico** de un proyecto de visualización BI. A diferencia del modelo transaccional de `implementacion-microservicio` (entidades CRUD con auditoría), este modelo se optimiza para **lectura rápida, renderizado eficiente y jerarquías de negocio**, usando denormalización inteligente y una estructura Fact + Dim (estrella o copo de nieve simplificado).

> [!IMPORTANT]
> **¿Cuándo usar este skill en lugar de `implementacion-microservicio`?**
> - El proyecto es de **visualización o reporte** (no gestión transaccional)
> - Los datos provienen de un **DWH, parquet o fuente analítica** (no de una BD operacional)
> - Las entidades no necesitan auditoría (CreatedBy, ModifiedDate) porque son de solo lectura
> - El requisito es **rendimiento de renderizado**: tablas con miles de filas que se agregan en la UI
>
> Si el proyecto mezcla visualización Y gestión (CRUD + reportes), usar `implementacion-microservicio` para las entidades transaccionales y este skill para el modelo analítico de lectura.

> [!NOTE]
> **Flujo de uso:**
> La salida de este skill (Modelo ER Analítico + descripción de jerarquías) alimenta directamente:
> - `viz-mock-frontend`: para mapear el ER a tipos TypeScript y datos MOCK
> - Producto EDS (repositorio aparte, con sus propios skills): si los datos necesitan un ETL previo antes de estar disponibles

---

## 📥 Entrada

El `MOD` de `especificaciones/` (skill `especificacion-funcional`) con su Viabilidad. De él salen:

1. **Granularidad, volumen, origen y frecuencia**: qué nivel de detalle tiene cada hecho y qué `INT` lo alimenta.
2. **Jerarquías**: cómo se agrupa la información (*línea → marca*).
3. **Indicadores**: los `IND` con su tipo y aditividad; los no aditivos (SOM, SOP, cumplimiento), acumulados e históricos.
4. **Filtros**: los de las secciones de los `PAN` que usan el modelo.
5. **Seguridad de fila**: el atributo por el que se restringe, si existe.

Además, las tablas, Parquet o vistas fuente que ya existen, y el ER v1 que `viz-revision-calculos` dejó en el `CONTRATO_BACKEND.md`
del módulo: es el punto de partida, y lo que cambie frente a él se anota en el contrato.

## 📤 Salida

1. **Modelo ER Analítico** (diagrama Mermaid): Fact + Dim con cardinalidades
2. **Tabla de jerarquías**: Descripción de los niveles de agrupación y su lógica de agregación
3. **Tabla de métricas y su origen**: el `IND` de cada métrica, su fuente, si se calcula en backend o frontend, y si es aditiva
4. **Decisiones de denormalización**: Qué tablas se colapsaron y por qué
5. **Advertencias de rendimiento**: Campos que podrían ser costosos en joins o agregaciones

El documento queda en el módulo o en `docs/`, y el `**Modelo físico:**` del `MOD` lo enlaza. La especificación no copia el ER.

---

## 🔄 Workflow

### Step 1: Identificar Métricas y Dimensiones

**1.1. Separar métricas de dimensiones**

Desde los requerimientos, clasificar cada elemento:

| Tipo | Pregunta clave | Ejemplo |
|------|---------------|---------|
| **Métrica** | ¿Es un número que se suma, promedia o calcula? | Venta Real, Presupuesto, % Cumplimiento |
| **Dimensión** | ¿Es una categoría por la que se filtra o agrupa? | País, Canal, Línea, Marca |
| **Jerarquía** | ¿Una dimensión contiene a otra? | Línea → Terapia → Marca |
| **Período** | ¿Se necesita historia o comparación temporal? | Mes actual, YTD, últimos 4 meses |

**1.2. Clasificar métricas por tipo de agregación**

Clasificar cada métrica como aditiva, semiaditiva o no aditiva según la sección 1 de
[reglas-calculo-bi](../reglas-calculo-bi/SKILL.md). De cada no aditiva, el modelo debe guardar sus componentes aditivos (numerador y denominador),
y de cada crecimiento, el período de comparación que necesita.

---

### Step 2: Diseñar el Modelo Estrella (Fact + Dim)

**2.1. Identificar la tabla de Hechos (Fact)**

La tabla de hechos es el **centro del modelo**: contiene las métricas numéricas y claves foráneas a las dimensiones.

Preguntas para identificarla:
- ¿Cuál es el nivel mínimo de detalle? (ej: marca × canal × período = una fila)
- ¿Qué métricas numéricas tiene cada fila?
- ¿Qué dimensiones la describen?

**2.2. Identificar las tablas de Dimensiones (Dim)**

Para cada dimensión, definir:
- ¿Tiene jerarquía interna? (Línea → Terapia → Marca → SKU)
- ¿Los atributos son estables (SCD tipo 1) o cambian con el tiempo?
- ¿Es necesario acceder a todos los niveles de la jerarquía por separado?

**2.3. Regla crítica de denormalización para rendimiento**

> [!IMPORTANT]
> **¿Cuándo aplanar (denormalizar) una jerarquía?**
> Si la UI siempre muestra todos los niveles de la jerarquía juntos y el volumen lo permite, **colapsarlos en una sola tabla mejora significativamente el rendimiento** al eliminar JOINs en el backend.

| Situación | Decisión | Justificación |
|-----------|----------|---------------|
| Jerarquía de 3 niveles, < 10K filas en Fact | ✅ Aplanar en Fact | Eliminar JOINs, reducir complejidad del handler |
| Jerarquía con atributos que cambian frecuentemente | ⚠️ Mantener Dim separada | Evitar actualizar miles de filas en Fact |
| Dimensión compartida entre múltiples tablas Fact | ⚠️ Mantener Dim separada | Consistencia y evitar duplicación |
| Dimensión con > 50 atributos propios | ⚠️ Mantener Dim separada | La Fact quedaría muy ancha |
| Solo se usa para filtrar, no para mostrar | ✅ Mantener como FK simple | No necesita Dim completa |

**Ejemplo de denormalización:**

Antes (normalizado — 4 JOINs en el handler):
```
CierreInfoFact → DimMarca → DimTerapia → DimLinea
```

Después (denormalizado — 0 JOINs si volumen lo permite):
```
CierreInfoFact { IdMarca, NombreMarca, IdTerapia, NombreTerapia, IdLinea, NombreLinea, ... }
```

---

### Step 3: Construir el Diagrama Mermaid Analítico

**3.1. Convenciones para el ER analítico**

- Las tablas **Fact** se nombran con el sufijo `Fact` (ej: `VentasFact`)
- Las tablas **Dim** se nombran con el prefijo `Dim` (ej: `DimMarca`)
- Las columnas deben indicar si son métricas (`decimal`) o descriptores (`string`)
- Incluir la granularidad en un comentario (ej: `%% Una fila por Marca × Canal × Período`)

**3.2. Template del diagrama**

```mermaid
erDiagram
    %% Granularidad: una fila por IdMarca × IdCanal × IdPeriodo
    VentasFact {
        int IdMarca FK
        int IdCanal FK
        int IdPeriodo FK
        decimal VentaReal
        decimal Budget
        decimal Revision1
        decimal VentaMercado
    }

    DimMarca {
        int IdMarca PK
        string NombreMarca
        int IdTerapia
        string NombreTerapia
        int IdLinea
        string NombreLinea
    }

    DimCanal {
        int IdCanal PK
        string NombreCanal
    }

    DimPeriodo {
        int IdPeriodo PK
        int Anio
        int Mes
        string Label
    }

    VentasFact ||--o{ DimMarca : "IdMarca"
    VentasFact ||--o{ DimCanal : "IdCanal"
    VentasFact ||--o{ DimPeriodo : "IdPeriodo"
```

> [!TIP]
> En el ejemplo anterior, `DimMarca` ya tiene denormalizados los atributos de Terapia y Línea. Esto elimina los JOINs `DimMarca → DimTerapia → DimLinea` y es válido cuando Terapia y Línea no tienen atributos propios relevantes más allá de Id y Nombre.

---

### Step 4: Documentar Jerarquías y Lógica de Agregación

**4.1. Tabla de jerarquías**

Para cada jerarquía, definir cómo se agregan los datos al subir de nivel:

| Nivel | Tabla/Campo | Agrega a | Métrica aditiva | Métrica no-aditiva |
|-------|-------------|----------|-----------------|--------------------|
| Marca | DimMarca.IdMarca | Terapia | SUM(VentaReal) | SUM(numerador) / SUM(denominador) |
| Terapia | DimMarca.IdTerapia | Línea | SUM(VentaReal) | SUM(numerador) / SUM(denominador) |
| Línea | DimMarca.IdLinea | Total | SUM(VentaReal) | SUM(numerador) / SUM(denominador) |

**4.2. Tabla de métricas y su origen**

Para cada indicador visible en la UI:

| Métrica | Fuente (tabla.campo) | Tipo | Calculada en | Fórmula |
|---------|---------------------|------|-------------|---------|
| Venta Real | VentasFact.VentaReal | Aditiva | Backend (SUM) | SUM(VentaReal) WHERE periodo = cierre |
| Presupuesto | VentasFact.Budget | Aditiva | Backend (SUM) | SUM(Budget) WHERE periodo = cierre |
| % Cumplimiento | Calculada | No-aditiva | Backend | safePct(SUM(Real), SUM(Budget)) |
| Crecimiento | Calculada | No-aditiva | Backend | safeCrecimiento(SUM(Real) de M, SUM(Real) de M-12) |
| SOM | VentasFact.VentaMercado | No-aditiva | Quien agrega el nivel | SUM(VentaReal) / SUM(VentaMercado) |
| Real YTD | VentasFact.VentaReal | Aditiva | Backend | SUM(VentaReal) WHERE periodo BETWEEN M_enero AND M_cierre |

---

### Step 5: Evaluar el Rendimiento del Modelo

**5.1. Estimación de volumen**

Para cada tabla, estimar:
- Número de filas en Fact: `[N marcas] × [M canales] × [K períodos]`
- Número de filas en cada Dim: conteo de registros únicos por dimensión

**5.2. Alertas de rendimiento**

Identificar y documentar:

> [!WARNING]
> **Señales de alerta en el modelo analítico:**
> - **Fact con más de 1M de filas y sin índices**: el handler tardará > 5 segundos. Considerar agregación previa (vistas materializadas, parquet pre-agregado).
> - **JOINs en cadena de más de 3 tablas**: señal de que la Dim puede denormalizarse.
> - **Métricas no-aditivas sin numerador/denominador**: el frontend no podrá re-agregar correctamente en jerarquías.
> - **DimPeriodo sin columnas Anio y Mes separadas**: los históricos y crecimiento mes-a-mes serán imposibles de calcular eficientemente.
> - **Filtros sobre campos sin índice en tablas grandes**: agregar recomendación de índice al documento.

**5.3. Estrategias de optimización**

| Problema | Estrategia |
|----------|-----------|
| Fact muy grande | Pre-agregar al nivel mínimo requerido por la UI (no al nivel de transacción) |
| Múltiples JOINs | Denormalizar Dim en Fact cuando las Dims son pequeñas y estables |
| Filtros lentos | Documentar campos candidatos a índice en la guía del backend |
| Métricas costosas (YTD, acumulados) | Pre-calcular en ETL (→ usar flujo EDS) y almacenar en Fact |

---

### Step 6: Validar con el Equipo y Siguientes Pasos

**6.1. Checklist de validación del modelo**

- [ ] Cada métrica visible en la UI tiene fuente definida (tabla.campo o fórmula)
- [ ] Las métricas no-aditivas tienen su numerador y denominador identificados
- [ ] El nivel de granularidad de la Fact soporta todos los filtros requeridos
- [ ] Las jerarquías de la UI están representadas en el modelo
- [ ] La DimPeriodo tiene `Anio` y `Mes` separados si hay históricos o crecimientos
- [ ] Las decisiones de denormalización están justificadas
- [ ] El volumen estimado es coherente con el rendimiento esperado
- [ ] Si hay métricas pre-calculadas requeridas, está identificado si las produce el EDS o el backend

**6.2. Determinar el siguiente paso**

| Situación | Siguiente skill |
|-----------|----------------|
| Los datos ya están disponibles en el DWH | `viz-mock-frontend` |
| Los datos requieren un ETL previo para estar disponibles | Producto EDS (repositorio aparte, con sus propios skills) |
| El modelo necesita un ETL Y una visualización | Primero el producto EDS, luego `viz-mock-frontend` |

---

## 📋 Plantilla de Salida

```markdown
# Modelo de Datos Analítico: [Nombre del Proyecto]

**Fecha:** [DD/MM/AAAA]
**ISI:** [Nombre]

---

## 1. Granularidad del Modelo

**Fact principal:** [Nombre de la tabla Fact]
**Granularidad:** Una fila por [Dimensión A] × [Dimensión B] × [Período]
**Volumen estimado:** [N filas aproximadas]

---

## 2. Diagrama ER Analítico

```mermaid
erDiagram
    %% Granularidad: [descripción]
    [NombreFact] {
        int IdDim1 FK
        int IdDim2 FK
        decimal Metrica1
        decimal Metrica2
    }

    [NombreDim1] {
        int IdDim1 PK
        string AtributoA
        string AtributoB
    }

    [NombreFact] ||--o{ [NombreDim1] : "IdDim1"
```

---

## 3. Jerarquías y Lógica de Agregación

| Nivel | Campo | Agrega a | Métricas aditivas | Métricas no-aditivas |
|-------|-------|----------|--------------------|----------------------|
| [Nivel 1] | [campo] | [Nivel 2] | SUM(...) | SUM(num)/SUM(den) |
| [Nivel 2] | [campo] | Total | SUM(...) | SUM(num)/SUM(den) |

---

## 4. Tabla de Métricas

| IND | Métrica | Fuente | Tipo | Calculada en |
|-----|---------|--------|------|-------------|
| [IND-NN] | [nombre] | [tabla.campo] | [Aditiva/No-aditiva] | [Backend/Frontend] |

---

## 5. Decisiones de Denormalización

| Tabla original | Decisión | Justificación |
|---------------|----------|---------------|
| [Dim colapsada en Fact] | Denormalizar | [Razón: volumen < X, solo atributos nombre/id] |
| [Dim mantenida separada] | Mantener Dim | [Razón: > 50 atributos, shared con otras Facts] |

---

## 6. Advertencias de Rendimiento

> [!WARNING]
> [Describir puntos de atención identificados: campos sin índice, métricas costosas, etc.]

---

## 7. Siguiente Paso Recomendado

[✅ Los datos están disponibles → viz-mock-frontend]
[⚙️ Se requiere ETL previo → producto EDS (repositorio aparte)]
```

---

## 📚 Referencias

- **Flujo de visualización**: [viz-mock-frontend](../viz-mock-frontend/SKILL.md)
- **Revisión de cálculos y contrato**: [viz-revision-calculos](../viz-revision-calculos/SKILL.md)
- **Backend del tablero (siguiente)**: [viz-backend-query](../viz-backend-query/SKILL.md)
- **Modelo transaccional (proyectos CRUD)**: [implementacion-microservicio](../implementacion-microservicio/SKILL.md)

## ⚠️ Notas Importantes

1. **Denormalizar con criterio, no por defecto**: Denormalizar mejora el rendimiento de lectura pero complica las actualizaciones. En un modelo de solo lectura (DWH, parquet) es casi siempre la decisión correcta.
2. **El volumen manda**: Un modelo perfectamente normalizado con JOINs sobre 10M de filas es más lento que un modelo denormalizado de 100K filas. Siempre estimar el volumen antes de decidir la estructura.
3. **Reglas de cálculo**: ratios no aditivos, división por cero y tiempo (`DimPeriodo` con `Anio` y `Mes`) en [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).
4. **Este modelo no tiene auditoría**: las Facts y Dims heredan de `Base`, no de `AuditableBase`. No son entidades transaccionales; son vistas del negocio. Igual nacen y cambian con revisiones de Alembic (skill `migraciones-alembic`).
5. **Si los datos requieren preparación**: Si alguna métrica o dimensión no existe directamente en el DWH y requiere un proceso de cálculo previo, documentarlo aquí y derivar al producto EDS (repositorio aparte, con sus propios skills) antes de continuar con las skills de visualización.
