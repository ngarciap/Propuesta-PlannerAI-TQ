# ADR 0002 · Los planes se guardan en SQL Server desde la fase MOCK

- **Estado:** aceptada; [ADR 0010](0010-datos-de-mercados-en-sql-server.md) reemplaza la lectura del Parquet y que la planeación solo exista en `BACK_MOCK`
- **Fecha:** 2026-12-05
- **Aprobó:** Líder del proyecto
- **Reemplaza:** la consecuencia de [ADR 0001](0001-motor-de-calculo-en-python-desde-mock.md) «el registro de operaciones se pierde al
  recargar la página hasta que existan versiones en SQL Server (DESA)».

## Contexto

El Planner pidió que lo digitado en SO Móvil y en la cuadrícula quede pendiente (en amarillo) hasta que presione «Guardar», y que
entonces se guarde en la base de datos, con «Deshacer» para lo no guardado. En la plantilla, `BACK_MOCK` significa «sin base»: la API no
migra ni abre conexión, y los módulos de planeación solo existen en `BACK_MOCK` porque leen el Parquet sintético (ADR 0001).

## Opciones

1. **Archivo JSON junto al Parquet.** Sin base, pero no es la base de datos que pidió el negocio y se rehace en DESA.
2. **SQL Server desde el MOCK.** La API abre conexión y migra cuando hay una base configurada (`BE_DB_NAME`), aunque esté en
   `BACK_MOCK`; los cálculos siguen sobre el Parquet y solo los planes van a la base.
3. **Una fila por operación** en lugar de una por plan. Las operaciones son de cinco tipos con campos distintos (una tabla por tipo o
   columnas vacías), y el plan siempre se lee y se escribe completo.

## Decisión

Opción 2, con una fila por plan (país · línea · tipo venta · año) en la tabla `PLANES` (no `PLAN`, palabra reservada de T-SQL): las operaciones en JSON, validadas con los esquemas
Pydantic al guardar y al leer, y una columna `VERSION` que sube en cada guardado. Un guardado sobre una versión anterior se rechaza
(concurrencia optimista).

## Consecuencias

- `core/database.hay_base()` decide si hay base: fuera de `BACK_MOCK`, o en `BACK_MOCK` con `BE_DB_NAME`. Con base, la API migra al
  arrancar. Sin base, «Guardar» responde que no está disponible y el plan vive solo en el navegador, como antes.
- Cada desarrollador necesita un SQL Server local para usar «Guardar» en el MOCK.
- El plan guardado es uno por contexto y lo comparten todos los Planners; quien guarda sobre una versión vieja debe recargar. Las
  versiones y escenarios de PAN-05 (copiar, congelar) son otro cambio.
