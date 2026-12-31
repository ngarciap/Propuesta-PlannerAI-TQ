# Propuesta · Los datos de mercados pasan del Parquet a SQL Server

- **Estado:** en curso; plan aprobado por el usuario. Etapas 0 a 3 implementadas el 2026-12-31; 4 pendiente.
- **Fecha:** 2026-12-31
- **Tipo:** cambio de almacenamiento. Decisión de arquitectura en [ADR 0010](../adr/0010-datos-de-mercados-en-sql-server.md).

## Qué cambia

Reales, forecast, PPTO, revisiones e inventario dejan de vivir en `base_plana.parquet` y pasan a tablas de SQL Server con llaves, tipos y
registro de cada cargue. La API los sigue calculando en memoria.

Línea, mercado y marca son **tres columnas independientes** en los hechos. Ninguna tabla dice a qué línea pertenece un mercado ni a qué
mercado pertenece una marca: la combinación existe porque hay datos con ella.

## Modelo de tablas

```mermaid
erDiagram
    DIM_PAIS ||--o{ FACT_MERCADO : ""
    DIM_LINEA ||--o{ FACT_MERCADO : ""
    DIM_MERCADO ||--o{ FACT_MERCADO : ""
    DIM_TIPO_VENTA ||--o{ FACT_MERCADO : ""
    FECHA_CARGUE ||--o{ FACT_MERCADO : ""
    DIM_PAIS ||--o{ FACT_MARCA : ""
    DIM_LINEA ||--o{ FACT_MARCA : ""
    DIM_MERCADO ||--o{ FACT_MARCA : ""
    DIM_MARCA ||--o{ FACT_MARCA : ""
    DIM_TIPO_VENTA ||--o{ FACT_MARCA : ""
    FECHA_CARGUE ||--o{ FACT_MARCA : ""

    DIM_PAIS {
        int ID PK
        nvarchar(80) NOMBRE UK
    }
    DIM_LINEA {
        int ID PK
        nvarchar(80) NOMBRE UK
    }
    DIM_MERCADO {
        int ID PK
        nvarchar(80) NOMBRE UK
    }
    DIM_MARCA {
        int ID PK
        nvarchar(80) NOMBRE UK
        bit ES_TQ
    }
    DIM_TIPO_VENTA {
        int ID PK
        nvarchar(80) NOMBRE UK
    }
    FACT_MERCADO {
        nvarchar(7) PERIODO PK
        int PAIS_ID PK, FK
        int LINEA_ID PK, FK
        int MERCADO_ID PK, FK
        int TIPO_VENTA_ID PK, FK
        nvarchar(10) ESCENARIO PK
        decimal(18-4) MERCADO
        bigint CARGUE_ID FK
    }
    FACT_MARCA {
        nvarchar(7) PERIODO PK
        int PAIS_ID PK, FK
        int LINEA_ID PK, FK
        int MERCADO_ID PK, FK
        int MARCA_ID PK, FK
        int TIPO_VENTA_ID PK, FK
        nvarchar(10) ESCENARIO PK
        decimal(18-4) EVACUACION
        decimal(18-4) COLOCACION
        decimal(18-4) INVENTARIO
        bigint CARGUE_ID FK
    }
    FECHA_CARGUE {
        bigint ID PK
        datetime2 FECHA
        nvarchar(50) ORIGEN
    }
```

`decimal(18-4)` es `DECIMAL(18,4)`; Mermaid no admite la coma. `FECHA_CARGUE` ya existe.

| Tabla | Una fila por | Contenido |
|---|---|---|
| `DIM_*` | nombre | Lista de valores válidos, sin columna que apunte a otra dimensión |
| `FACT_MERCADO` | mes × país × línea × mercado × tipo venta × escenario | Tamaño del mercado, una sola vez y no repetido por marca |
| `FACT_MARCA` | lo anterior × marca | Evacuación, colocación e inventario |

### Decisiones

- **Sin jerarquía.** Una marca puede estar en varios mercados, un mercado en varias líneas y la combinación puede cambiar entre meses, sin
  cambiar el esquema.
- **Identificador en el hecho y nombre en la dimensión.** Corregir un nombre es cambiar una fila. Además, SQL Server compara sin distinguir
  mayúsculas y pandas sí: con nombres en los hechos, «Marca A» y «marca a» pasarían la llave y se verían como dos.
- **`ESCENARIO` es una fila, no una columna.** Valores: `REAL`, `FCST`, `PPTO`, `REV1` a `REV4` y `EPM`, restringidos con `CHECK`. Agregar una
  revisión no cambia la tabla.
- **`ES_TQ` va en la marca:** una marca es de TQ en todos los países.
- **Participación y cobertura no se guardan.** No son aditivas (RN-05) y se calculan.
- **Restricciones:** `PERIODO` con formato `AAAA-MM`; mercado, evacuación y colocación no negativos; `MERCADO` obligatorio.
- **Una marca sin su mercado se reporta en el cargue**, no se impide con una llave foránea: es una de las sorpresas esperables.

## Hallazgo: el motor suponía una jerarquía (corregido en la etapa 2)

Las tablas flexibles no bastaban. El motor buscaba cada marca solo por su nombre y tomaba **el primer mercado que encuentra**
(`mercado_de` y `_matriz` en `modules/planeacion/service.py`), como lo definía `MOD-01`: «una marca pertenece a un único mercado».

Lo comprobé con datos sintéticos, agregando «Marca A» también en «Antigripales» (Colombia, Analgésicos, Comercial, 2027):

| | Evacuación del plan |
|---|---|
| Sin la segunda ubicación | 258.196 |
| Con 55.212 adicionales de «Marca A» en el segundo mercado | 258.196 |

**La cifra se perdía sin ningún aviso.** Por eso la propuesta incluyó que el motor identifique la marca por mercado + marca. Alcanza también a
las operaciones guardadas en `PLANES`, a la cuadrícula y al asistente, que nombraban solo la marca.

## Rendimiento

La API lee todo una vez, lo deja en memoria y recarga solo cuando hay un cargue nuevo. Medido en el equipo local, con tablas temporales y
datos sintéticos:

| Filas de la base plana | `FACT_MERCADO` | `FACT_MARCA` | Insertar | Leer y rearmar |
|---|---|---|---|---|
| 12.768 (hoy) | 3.424 | 34.544 | 0,6 s | 81 ms |
| 102.144 (8 veces más) | 27.392 | 276.352 | 4,7 s | 581 ms |

La tabla rearmada resultó idéntica a la base plana en ambos casos (sin comparar `es_tq`, que no se cargó en la medición). Ese tiempo se paga
al arrancar y tras un cargue, no en cada consulta. No está medido en Azure ni con el volumen real.

## Cargue

1. Valida columnas, tipos, duplicados y rangos antes de escribir.
2. Reemplaza los datos en una sola transacción: entra todo o nada.
3. Registra el cargue en `FECHA_CARGUE`, que avisa a la API que debe recargar.
4. Informa nombres nuevos, marcas sin mercado y combinaciones que cambiaron. No las bloquea.

## Etapas

Cada una se aprueba y se entrega por separado.

| Etapa | Entrega | Se da por buena si |
|---|---|---|
| 0 | Cerrar `GET /api/ParquetUpload/datos-crudos`, que entrega la base completa a cualquier usuario autenticado. Ninguna pantalla lo usa | El endpoint ya no existe. **Hecha** |
| 1 | Migración con las tablas y cargue desde el generador sintético | Lo leído de SQL Server es igual a la base plana, celda por celda. **Hecha** |
| 2 | El motor identifica la marca por mercado + marca, con conversión de los planes guardados, y suma un mercado que está en dos líneas | Pasan los casos de «Marca A» en dos mercados y de un mercado en dos líneas, y ninguna cifra actual cambia. **Hecha**: 2.209 vistas comparadas antes y después, sin diferencias |
| 3 | La API lee de SQL Server con memoria intermedia; se retiran el Parquet y la sección «Base plana» del MER, y `POST /api/Cargue` reemplaza su cargue. La conversión de planes guardados se conserva hasta que haya corrido en todos los ambientes | Mismas cifras en todas las pantallas y recálculo dentro de la meta del PRD (2 s). **Hecha**: 2.209 vistas sin diferencias |
| 4 | Medición en Azure con el volumen real | Tiempos aceptados por el negocio |

La etapa 2 va antes de la 3 para que ningún dato real llegue a un motor que lo pueda omitir.

## Delta de `docs/que-hace/`

- Añade `datos-de-mercados.md` (etapa 1).
- Modifica `espacio-de-planeacion.md`, `so-movil.md`, `grafica.md`, `viabilidad.md`, `asistente.md`, `configuracion.md`, `guardar-planes.md` y
  `mer.md`.
- Especificación: `MOD-01` deja de declarar la jerarquía línea → mercado → marca; `PAN-13` pierde la base plana.

## Decisiones del negocio (2026-12-31)

1. **Marca en dos mercados:** se planea por separado en cada uno.
2. **Mercado en dos líneas:** al ver «(Todos)», las dos partes se suman. Lo implementó la etapa 2.
3. **Marca de TQ:** lo es en todos los países, así que `ES_TQ` queda en `DIM_MARCA`.

## Fuera de alcance

Conexión con el DWH (INT-01), versiones de forecast y sus características (INT-02), versiones del plan (PAN-05), permisos por país, línea y
marca (RN-30) e historial de cargues anteriores: un cargue reemplaza los datos y la recuperación depende de los respaldos.
