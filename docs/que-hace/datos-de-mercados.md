# Datos de mercados en SQL Server

Decisión de arquitectura: [ADR 0010](../adr/0010-datos-de-mercados-en-sql-server.md).

## Qué hace hoy

- Reales, forecast, PPTO, revisiones, inventario y la colocación de EPM viven en SQL Server. De ahí salen todas las cifras de la planeación, la
  viabilidad y el asistente. Sin una base configurada esas pantallas responden que no la hay; con la base vacía, que no hay datos cargados.
- El Administrador reemplaza todos los datos con `POST /api/Cargue`, que recibe un `.xlsx` o `.csv`. No tiene pantalla.
- Línea, mercado y marca son columnas independientes. Una marca puede estar en varios mercados y un mercado en varias líneas; ninguna tabla
  guarda una jerarquía.
- `python scripts/datos_demo.py` reemplaza esos datos por los sintéticos, los vuelve a leer y comprueba que sean iguales a los
  generados. Solo funciona con un SQL Server local.
- Un cargue nuevo se ve en el siguiente cálculo, sin reiniciar la API. Los planes guardados no cambian.
- El cargue entra completo o no entra. Se rechaza si faltan columnas, hay filas repetidas, cifras negativas (salvo el inventario), periodos sin
  formato `AAAA-MM`, un nombre escrito con mayúsculas distintas, una marca que aparece como TQ y como competencia, o un mercado con
  cifras distintas entre sus marcas.
- Al terminar informa las combinaciones de línea, mercado y marca que aparecen o desaparecen, y cuántas cifras de marca no tienen mercado.
  No las rechaza.

## Cómo funciona

- `modules/cargue/`: `models.py` tiene las tablas; `service.py`, `validar`, `cargar` y `leer`; `router.py`, el endpoint; y `memoria.py`, los datos en memoria.
- **Archivo:** una fila por periodo, país, línea, mercado, marca y tipo de venta, con las columnas de `COLUMNAS` (`service.py`); las demás se
  ignoran. El CSV va separado por comas y el periodo como texto.
- **Endpoint:** exige el rol Administrador y tiene los límites `BE_MAX_ARCHIVO_MB` y `BE_LIMITE_ESCRITURA`. Responde el resumen del cargue; 400 si no
  puede leer el archivo, 413 si es muy grande y 422 con los motivos si los datos no son válidos.
- **Memoria:** cada proceso de la API lee todos los datos una vez y los conserva. En cada solicitud compara el último `FECHA_CARGUE` y vuelve a
  leer solo si cambió. El [corte de los reales](configuracion.md) se aplica sobre esa copia. Si un cargue termina mientras se leen, repite la lectura.
  Mientras un cargue está en curso, las consultas siguen con las cifras anteriores.
- Las rutas obtienen los datos con `datos_de_planeacion` (`modules/configuracion/dependencias.py`): 503 sin base y 404 sin datos.
- `FACT_MERCADO` guarda el tamaño del mercado una vez por mes, país, línea, mercado, tipo de venta y escenario. `FACT_MARCA` agrega la marca, con
  evacuación, colocación e inventario.
- `ESCENARIO` vale `REAL`, `FCST`, `PPTO`, `REV1` a `REV4` o `EPM`.
- Las dimensiones (`DIM_PAIS`, `DIM_LINEA`, `DIM_MERCADO`, `DIM_MARCA`, `DIM_TIPO_VENTA`) conservan su identificador entre cargues. Un nombre que deja
  de venir permanece en la lista.
- Cada fila indica su cargue en `FECHA_CARGUE`. Las cifras anteriores no se conservan.
- Revisión `20261231_df70c156df49_crear_datos_de_mercados`. Las cifras se guardan con cuatro decimales.
- Pruebas: `tests/modules/cargue/`, `scripts/tests/test_datos_demo.py` y `tests/e2e/sin-jerarquia.spec.ts`, que carga un archivo por el endpoint.

## Dudas

- `FECHA_CARGUE` guarda cuándo y desde dónde se cargó, no quién.
