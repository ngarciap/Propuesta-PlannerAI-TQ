# ADR 0010 · Los datos de mercados viven en SQL Server, sin jerarquía de producto

- **Estado:** aceptada; en implementación por etapas
- **Fecha:** 2026-12-31
- **Aprobó:** Líder del proyecto
- **Reemplaza:** la lectura del Parquet que fijan [ADR 0001](0001-motor-de-calculo-en-python-desde-mock.md) y
  [ADR 0002](0002-planes-guardados-en-sql-server-desde-mock.md).

## Contexto

La base plana Parquet no valida lo que recibe, no controla quién la cambió y repite el tamaño del mercado en cada marca. El negocio pide
integridad y seguridad sin perder velocidad. También advierte que la relación entre línea, mercado y marca puede no respetarse en los datos
reales.

## Opciones

1. **Seguir con Parquet** y agregar validaciones. Rápido, pero sin llaves, transacciones ni permisos por tabla.
2. **Dimensión de producto única** (línea, mercado y marca en una fila). Menos columnas en los hechos, pero cada combinación nueva es un
   producto nuevo y la jerarquía queda escrita en la dimensión.
3. **Tres dimensiones independientes**, cada una como columna del hecho. Admite cualquier combinación; a cambio, la base no puede detectar una
   combinación equivocada.

Para la velocidad: consultar SQL Server en cada petición, o leer una vez y calcular en memoria.

## Decisión

Opción 3, con lectura a memoria y recarga cuando cambia `FECHA_CARGUE`. Modelo, mediciones y etapas en la
[propuesta](../por-cambiar/datos-de-mercados-en-sql-server.md).

## Consecuencias

- El cargue debe informar las combinaciones nuevas, porque el esquema no las rechaza.
- El motor identifica la marca por mercado + marca, y las operaciones guardadas llevan ambos.
- Cada proceso de la API guarda su propia copia en memoria.
- La aplicación necesita SQL Server para planear, también en desarrollo local.
- Los endpoints de planeación ya no dependen de `BE_USE_MOCK`: existen en todo ambiente, con su rol.
- El archivo de datos entra por `POST /api/Cargue`; `pyarrow` y `BE_PARQUET_DIR` se retiran.
