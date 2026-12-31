# Datos de mercados en SQL Server

Decisión de arquitectura: [ADR 0010](../adr/0010-datos-de-mercados-en-sql-server.md).

## Qué hace hoy

- SQL Server tiene las tablas para reales, forecast, PPTO, revisiones, inventario y la colocación de EPM. **Ninguna pantalla las usa todavía:** la
  planeación sigue leyendo la base plana Parquet.
- Línea, mercado y marca son columnas independientes. Una marca puede estar en varios mercados y un mercado en varias líneas; ninguna tabla
  guarda una jerarquía.
- `python scripts/datos_demo.py --sql` reemplaza esos datos por los sintéticos, los vuelve a leer y comprueba que sean iguales a los
  generados. Solo funciona con un SQL Server local y no toca el Parquet.
- El cargue entra completo o no entra. Se rechaza si faltan columnas, hay filas repetidas, cifras negativas (salvo el inventario), periodos sin
  formato `AAAA-MM`, un nombre escrito con mayúsculas distintas, una marca que aparece como TQ y como competencia, o un mercado con
  cifras distintas entre sus marcas.
- Al terminar informa las combinaciones de línea, mercado y marca que aparecen o desaparecen, y cuántas cifras de marca no tienen mercado.
  No las rechaza.

## Cómo funciona

- `modules/cargue/`: `models.py` tiene las tablas y `service.py`, `validar`, `cargar` y `leer`. `leer` devuelve los datos con la forma de la base plana.
- `FACT_MERCADO` guarda el tamaño del mercado una vez por mes, país, línea, mercado, tipo de venta y escenario. `FACT_MARCA` agrega la marca, con
  evacuación, colocación e inventario.
- `ESCENARIO` vale `REAL`, `FCST`, `PPTO`, `REV1` a `REV4` o `EPM`.
- Las dimensiones (`DIM_PAIS`, `DIM_LINEA`, `DIM_MERCADO`, `DIM_MARCA`, `DIM_TIPO_VENTA`) conservan su identificador entre cargues. Un nombre que deja
  de venir permanece en la lista.
- Cada fila indica su cargue en `FECHA_CARGUE`. Las cifras anteriores no se conservan.
- Revisión `20261231_df70c156df49_crear_datos_de_mercados`. Las cifras se guardan con cuatro decimales.
- Pruebas: `tests/modules/cargue/test_datos_de_mercados.py` y `scripts/tests/test_datos_demo.py`.
