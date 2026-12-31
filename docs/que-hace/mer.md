# MER de la App (`/mer`)

Especificación: PAN-13 en `especificaciones/`.

## Qué hace hoy

- Solo el rol Administrador ve la opción «MER de la App», en el grupo Configuración del menú, y puede abrir la pantalla; el endpoint también exige ese rol.
- **SQL Server:** una tarjeta por tabla del esquema por defecto de la conexión, con su número de filas y sus columnas: tipo, llave primaria,
  obligatoria y, si hay una llave foránea declarada, a qué columna apunta. Incluye `alembic_version`, la tabla de control de las migraciones.
  Hoy solo `FACT_MERCADO` y `FACT_MARCA` tienen llaves foráneas ([Datos de mercados](datos-de-mercados.md)).
- **Base plana:** una tarjeta con las columnas y tipos del Parquet que alimenta la planeación.
- Si falta SQL Server o la base plana, la sección lo dice y la otra se muestra igual.
- «Recargar» vuelve a leer la estructura. Si la consulta falla, muestra el mensaje de error.
- No muestra datos ni el nombre del servidor.

## Cómo funciona

- Backend: `GET /api/Mer/esquema` en `modules/mer/`. Las columnas y llaves salen del inspector de SQLAlchemy; las filas, del catálogo
  (`sys.partitions`), sin recorrer las tablas. De la base plana solo se leen los metadatos del archivo, y únicamente con `BE_USE_MOCK=BACK_MOCK`.
- No hay caché: cada consulta lee el estado actual.
- Frontend: `src/modules/mer/`, ruta `mer` en `App.tsx` y entrada en `menuItems.tsx`. El asistente de voz la conoce por `PANTALLAS`
  (`modules/asistente/navegacion.py`).
- Pruebas: `tests/modules/mer/`, `MerPage.test.tsx` y `tests/e2e/mer.spec.ts`.
