# MER de la App (`/mer`)

Especificación: PAN-13 en `especificaciones/`.

## Qué hace hoy

- Solo el rol Administrador ve la opción «MER», en el grupo Configuración del menú, y puede abrir la pantalla; el endpoint también exige ese rol.
- **Relaciones:** un diagrama con las tablas que se relacionan y una flecha de cada llave foránea a la columna que referencia. Debajo nombra las tablas sin
  relaciones. No se puede mover, acercar ni exportar.
- **SQL Server:** una tarjeta por tabla del esquema por defecto de la conexión, con su número de filas y sus columnas: tipo, llave primaria,
  obligatoria y, si hay una llave foránea declarada, a qué columna apunta. Incluye `alembic_version`, la tabla de control de las migraciones.
  Tienen llaves foráneas `FACT_MERCADO`, `FACT_MARCA` ([Datos de mercados](datos-de-mercados.md)) y `PLANES` ([Guardar planes](guardar-planes.md)).
- Sin SQL Server configurado, la pantalla lo dice.
- «Recargar» vuelve a leer la estructura. Si la consulta falla, muestra el mensaje de error.
- No muestra datos ni el nombre del servidor.

## Cómo funciona

- Backend: `GET /api/Mer/esquema` en `modules/mer/`. Las columnas y llaves salen del inspector de SQLAlchemy; las filas, del catálogo
  (`sys.partitions`), sin recorrer las tablas.
- No hay caché: cada consulta lee el estado actual.
- Frontend: `src/modules/mer/`, ruta `mer` en `App.tsx` y entrada en `menuItems.tsx`. El asistente de voz la conoce por `PANTALLAS`
  (`modules/asistente/navegacion.py`).
- `pages/Diagrama.tsx` dibuja en SVG, sin librerías: las tablas con llaves foráneas a los lados y las referenciadas en el centro.
- Pruebas: `tests/modules/mer/`, `MerPage.test.tsx` y `tests/e2e/mer.spec.ts`.
