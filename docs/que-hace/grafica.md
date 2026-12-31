# Gráfica (`/grafica`)

Especificación: PAN-11 y MOD-01 (IND-01 a IND-03, IND-18 e IND-19) en `especificaciones/`.

## Qué hace hoy

- Pantalla propia en el menú, «Planeación > Gráfica», solo para el rol Planner. Reproduce la gráfica de la presentación «Gráficas Mercados TQ»: mismos
  colores y series, con la tabla alineada debajo. Todo escala con el ancho, y la gráfica además crece hasta llenar el alto libre de la
  pantalla; por debajo de 1.600 px se desplaza
  horizontalmente y los nombres de las filas quedan fijos.
- **Eje de tiempo:** siete años (promedio mensual), un espacio y los meses de julio del año anterior a diciembre del siguiente.
- **Series:** barras de mercado real, PPTO y escenario; una línea por marca (todas las de TQ, en rojo, y competidores hasta completar
  diez); Vta Normalizada; rombos de los objetivos de participación; y las tendencias de corto (13 meses) y largo plazo (36 meses). El
  resto de competidores y el total TQ solo van en la tabla.
- **Forecast:** el botón «Visualizar forecast», apagado al abrir la aplicación, conservado al cambiar de pantalla y también manejable por voz, agrega barras naranjas de mercado y rombos naranja oscuro de participación (marca elegida o total TQ)
  en los meses sin real y en el año siguiente. En un segundo las barras suben y los rombos aparecen de izquierda a derecha, y al apagarlo ocurre lo
  contrario, salvo que el sistema pida reducir el movimiento. No cambia con lo digitado. Mientras se ve, la tabla muestra sus dos filas al final, que aparecen y se van
  desvaneciéndose en el mismo segundo; al
  ocultarse, su espacio queda en blanco para que la gráfica no cambie de alto. Como el plan parte del forecast, en el
  año siguiente ambos coinciden hasta que se digita.
- **Recuadro del cursor:** lista solo las series con cifra en ese mes o año; si es más alto que la gráfica, se extiende sobre la tabla.
- **Unidades:** mercado en miles de la unidad de la fuente con un decimal; participación en puntos, sin %.
- **Edición:** en la tabla, de enero a diciembre del año siguiente: el mercado con un mercado filtrado (y su línea, si está en varias), y la participación
  objetivo con una marca. La evacuación no aparece en esta pantalla: es el resultado del plan y se ve en SO Móvil. Si la evacuación de un mes se digitó en SO
  Móvil, cambiar el mercado de ese mes la mantiene y mueve la participación; digitar la participación la reemplaza. Es el mismo plan de [SO Móvil](so-movil.md) y [Planeación Tabular](espacio-de-planeacion.md), con el mismo
  amarillo, «Guardar», «Deshacer» y aviso ([Guardar y deshacer](guardar-planes.md)). En las cifras la coma es decimal; sin coma, el
  punto también lo es.
- **Teclado:** como en [SO Móvil](so-movil.md), pero Enter avanza hacia la derecha, y arriba y abajo pasan entre el mercado y la participación. El mercado
  se copia en miles: pegarlo en SO Móvil, que va en unidades, no lo convierte.
- **Al abrir** quedan elegidos los mismos filtros que en [SO Móvil](so-movil.md): primer país, línea, mercado y marca. Desde ahí los
  filtros son una sola selección para las dos pantallas y la [Tabla](espacio-de-planeacion.md), que no usa el escenario: cambiarlos en una los cambia en las otras, y duran hasta recargar la aplicación.
  Se pasa de una a otra sin guardar y sin perder lo digitado.
- **Filas que se planean** (mercado y objetivo de participación del escenario): llevan completas el tono claro de su variable en SO Móvil (tokens `--color-somovil-*-mes`), para ubicarlas de
  un vistazo; lo digitado sin guardar se ve en amarillo.
- **Escenario:** es el mismo que esté elegido en SO Móvil, y cambiarlo aquí lo cambia allá. Al abrir o recargar la aplicación es PPTO. Cada revisión se ve desde su trimestre; PPTO, solo en el año siguiente. En
  el año siguiente el azul siempre es el plan, sin importar el escenario. Los estimados del año en curso digitados en SO Móvil o Planeación Tabular reemplazan al escenario en su mes y en
  el promedio del año; aquí no se digitan.

## Cómo funciona

- `POST /api/Planeacion/grafica` recibe los mismos filtros y planes de `/so-movil` y devuelve los
  ejes, las filas ya calculadas y las tendencias. El navegador no calcula cifras: solo escala, da formato y dibuja.
- `services/grafica.ts` arma las opciones de ECharts y el formato; `pages/TablaGrafica.tsx`, la tabla; `pages/GraficaPage.tsx`, la página.
- El forecast viene en la misma respuesta, en `forecast`, aparte de las demás filas: encenderlo no consulta al servidor.
- Los filtros compartidos viven en `pages/usePlanes.ts`, junto a los planes.
- `pages/useInformeEditable.tsx` lleva las listas de filtros, la consulta y la edición, y lo comparten SO Móvil y esta pantalla.
- La alineación depende de que el margen de la gráfica y el ancho de la columna de nombres usen los mismos porcentajes en
  `grafica.ts` y `TablaGrafica.tsx`; la prueba E2E de CA-11-01 la revisa.
- Los colores son los tokens `--color-grafica-*` de `src/index.css`.
- El [asistente](asistente.md) recibe el mercado filtrado y el escenario, como en SO Móvil.
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`.

## Datos

Usa la base plana de `scripts/datos_demo.py`, con ocho competidores por mercado. Una base con menos competidores se ve con menos líneas.

## Dudas

- En los meses abiertos del año en curso la Vta Normalizada usa el forecast de colocación, porque las revisiones no traen colocación; no cambia con los estimados digitados.
- La tendencia gris del bloque de años es la recta de los promedios anuales; la presentación usa otra que no se pudo deducir.
