# Pantalla «Gráfica»: planear sobre la gráfica de Mercados TQ

- **Estado:** implementada y verificada el 2026-12-28; aprobada por el Planner.
- **Tipo:** funcionalidad.

**Resultado:** nueva opción de menú «Gráfica» (`/grafica`, rol Planner) que reproduce la gráfica de las diapositivas 2 a 14 con su tabla debajo. Las celdas del escenario se editan ahí mismo y la gráfica se redibuja al instante.

## Qué se calca
- **Barras (eje MCDO):** real gris `#A6A6A6`, Ppto 2026 rosado `#E6B9B8`, escenario azul `#8EB4E3`.
- **Líneas (eje SOM):** una por marca con los colores del original, TQ en rojo, «Vta Normalizada» verde punteada. Objetivos en rombos: rojo el Ppto, azul el escenario.
- **Tendencias punteadas del mercado, hasta dic-27:** negra de corto plazo, recta de los últimos 13 meses reales (coincide con la imagen); gris de largo plazo, recta de los últimos 36 meses reales.
- **Vta Normalizada:** promedio de la colocación TQ del mes y los dos anteriores. Como se dibuja en el eje SOM, se divide entre el mercado del mes. En 2027 usa la colocación del plan, así que se mueve al editar.
- **Tabla:** cada columna alineada con su barra, símbolo de la serie junto al nombre, cuadrícula gris, cifras con un decimal, títulos y pies de la diapositiva.
- **Columnas:** 7 años (promedio mensual, como el original), un espacio y los meses de jul-25 a dic-27, para planear el año completo.

## Qué se edita
- Mercado y participación objetivo de enero a diciembre de 2027, en las filas azules de la tabla. Mercado con un mercado filtrado; participación, además, con una marca.
- La evacuación no existe en la gráfica original: agrego una fila editable al final de la tabla.
- Es el mismo plan de Planeación Tabla y SOMóvil: mismo amarillo, «Guardar (N)», «Deshacer» y aviso al salir.

## Cómo
- **API:** nuevo `POST /Planeacion/grafica`, que reutiliza el motor, los filtros y los planes de SO Móvil y agrega las series por marca. Sin migraciones.
- **WEB:** `GraficaPage` con el `Chart` (ECharts) existente y la celda editable actual; extraigo de `SoMovilPage` la edición compartida. Menú, ruta y tarjeta en Inicio.
- **Datos sintéticos:** hoy hay 2 competidores por mercado; agrego 6 ficticios, sin mover las demás cifras, para que se parezca al original. Ninguna cifra ni laboratorio del PPTX entra al repositorio.
- **Alternativa descartada:** SVG propio; da control total, pero duplica ejes, tooltips y escalas que ECharts ya resuelve.
- **Documentos:** propuesta en `docs/por-cambiar`, PAN-11, `docs/que-hace/grafica.md`, menú e inicio.
- **Verificación:** pytest, Vitest, E2E (editar, guardar y ver lo mismo en SOMóvil) y comparación visual contra la diapositiva 2.

## Por confirmar (si aprueba sin comentarios, uso lo propuesto)
1. **Nov-26 real:** el original repite ahí la cifra de la revisión; propongo dejarlo vacío porque el cierre es octubre.
2. **Tendencia gris en el bloque de años:** el original también la dibuja de 2021 a 2026, con una pendiente que no sale de los promedios anuales ni de la recta mensual. Propongo la recta de los promedios anuales visibles; quedará más inclinada que en la imagen.

## Fuera de alcance
- Las dos tablas azules de TACC, crecimientos y pendientes; arrastrar barras o rombos con el ratón; editar 2026; exportar a PowerPoint; nivel laboratorio o segmento (los datos actuales llegan a marca y mercado).

## Delta de documentación
- `docs/que-hace/grafica.md`: se agrega. `inicio.md`, `guardar-planes.md`, `espacio-de-planeacion.md` y `so-movil.md`: se modifican.
- `especificaciones/`: PAN-11 nuevo; IND-18 e IND-19 en MOD-01.

## Diferencias con lo propuesto
- `Chart` ahora sigue el ancho de su contenedor: antes ignoraba el primer cambio de tamaño y la gráfica no coincidía con la tabla.
- Las cifras usan coma decimal, como el resto de la aplicación; la presentación usa punto.
