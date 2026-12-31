# SO Móvil (`/so-movil`)

Especificación: PAN-09 y MOD-01 (IND-01 a IND-03, IND-14 a IND-17) en `especificaciones/`.

## Qué hace hoy

- Pantalla propia en el menú, «Planeación > SOMóvil», solo para el rol Planner. Dibuja la hoja «SO Movil» del libro de presupuesto de mercados con
  su formato: bordes, anchos y altos al 100 % y la columna de meses en el medio. Las columnas espaciadoras vacías entre bloques
  miden 16 px para no abrir huecos; las cifras, porcentajes y ritmos van a la derecha y los encabezados centrados. La fuente es la de la
  aplicación.
- **Tres tablas** con las mismas filas y columnas, una debajo de otra: Mercado (azul petróleo), Participación o SOM (vinotinto) y Evacuación (magenta).
  Cada una usa tres tonos: oscuro en los encabezados y la columna de meses, claro en los meses de los escenarios y medio en sus
  trimestres. El amarillo es solo para lo que está sin guardar. En la Nueva Proyección, los meses y trimestres
  que ya son todo real van en blanco con el marco gris de los reales históricos.
- **Evacuación:** la de TQ; sus trimestres, acumulados y total año suman los meses. **Participación:** en puntos con un decimal, sin el símbolo %; cualquier
  período o nivel agregado es la suma de la evacuación entre la suma del mercado de los meses que tienen ambas. Su % ∆ y su Cump. % son
  relativos, y sin dato queda en blanco.
- **Encabezado y filtros:** título con la moneda del país y el escenario (PPTO o 1RA. a 4TA. REV.; abre en PPTO y se
  comparte con la [Gráfica](grafica.md)); recuadros PAÍS, MERCADO
  (línea › mercado; «(Todas)» y «(Todos)» suman), MARCA y TIPO VENTA, con las listas en el lugar del valor. MARCA
  ofrece las marcas TQ del mercado elegido, filtra solo la evacuación y la participación, y vuelve a «(Todas)» al cambiar país, línea o
  mercado. Las tablas de evacuación y participación repiten los filtros como texto.
- **Al abrir** quedan elegidos el primer país, la venta Comercial, la primera línea, su primer mercado y la primera marca TQ de ese
  mercado (`inicial` en `GET /api/Planeacion/contextos`), listos para planear. Los filtros se
  comparten con la [Gráfica](grafica.md) y, menos el escenario, con la [Tabla](espacio-de-planeacion.md), y se conservan al cambiar de pantalla, hasta recargar la aplicación.
- **Mes de corte:** el último con real cargado, o el que fije el Administrador en [Configuración](configuracion.md).
- **Columnas visibles:** cinco años de real, PPTO del año, la revisión que corresponde al corte con su Cump. % y su aproximación del año
  siguiente, REAL con Cump. % contra el PPTO, % ∆ y Cump. % contra la revisión vigente, PPTO del año siguiente, Nueva Proyección de dos
  años y Proyección Pronóstico de dos (el año en curso y el siguiente; 2028 no se muestra). Filas: meses, trimestres, acumulados de 6 y 9 meses y total año, cada resumen con su % ∆. Lo que
  el libro tiene oculto (otras revisiones, año+2 del PPTO y de la Nueva Proyección, año móvil, tendencias) no se muestra.
- **Nueva Proyección:** el año en curso es real en los meses cerrados y arranca en el escenario en los abiertos (estimados); el año+1 arranca
  en el forecast. Se editan los meses estimados y el año+1, solo con un mercado filtrado: escribir una cifra fija ese mes;
  dejarla vacía lo devuelve a su cifra inicial. El estimado digitado es uno solo para todos los escenarios. Cuando llega el real de un mes,
  reemplaza lo digitado, que queda guardado y solo reaparece si el corte retrocede. Si el corte avanzó con la pantalla abierta, la cifra se
  rechaza. La evacuación y la participación se digitan igual, pero con una marca elegida: en cada mes manda la
  última digitada de las dos y la otra se calcula; si cambia el mercado, se mantiene la digitada. Salir de una celda sin cambiar su
  texto no fija nada. Lo digitado queda en amarillo hasta «Guardar»; «Deshacer» vuelve a lo guardado de una vez y
  cambiar un filtro con cifras sin guardar pide confirmación ([Guardar y deshacer](guardar-planes.md)).
- **Teclado:** al abrir una celda su texto queda seleccionado, y lo que se escribe o se pega lo reemplaza. Enter confirma y abre el mes siguiente,
  sin pasar por trimestres ni totales, y se detiene en diciembre; Shift+Enter va al anterior. Las flechas confirman y abren la celda
  editable vecina de la misma tabla; con el texto ya cambiado, izquierda y derecha mueven el cursor. Escape cancela y una cifra inválida
  no avanza. Ctrl+C y Ctrl+V copian la cifra de una celda como se ve, con su redondeo; no hay rangos de varias celdas.
- **Digitar rápido:** las cifras se calculan en fila, una tras otra, y «Guardar» espera a que termine. Si una se rechaza, su motivo
  sigue a la vista y las demás quedan. «Deshacer» o cambiar un filtro descarta lo que falte por calcular.
- **Ritmos históricos:** bajo cada columna, el ritmo de cada trimestre frente al anterior; en la columna de meses, el PROM 5 AÑOS de los
  históricos sin atípicos. La participación no lleva ritmos.
- Al abrir el panel del asistente, la tabla se desplaza sola al extremo derecho (y lo mantiene mientras el panel termina de abrirse), para dejar a la vista las columnas finales.

## Cómo funciona

- `POST /api/Planeacion/so-movil` recibe los filtros y los planes del navegador (`contexto` y `operaciones`, como en
  `/calcular`). La marca exige un mercado. Devuelve el año en curso, el mes de corte, los mercados de la línea, si se puede editar y, por columna, sus 12 meses
  (`cifra`) o qué columnas compara (`cumplimiento`, `variacion`), con la columna contra la que se calculan el % ∆ y el ritmo del primer trimestre.
  `columnas` trae el mercado y `evacuacion` las mismas columnas con la evacuación; el navegador arma la participación con ambas.
- Las cifras de un nivel agregado son la suma de los mercados (el mercado se repite en cada marca de la base y se toma una vez por línea). Un
  mercado en varias líneas suma sus partes; sin línea elegida `linea_del_mercado` llega vacía, no se edita y la pantalla pide la línea (RN-166). Para el
  año+1 el servidor parte del forecast de cada mercado y, por cada plan del navegador de ese año, país y tipo venta, corre el motor de
  PAN-01 (`calcular`) y reemplaza los mercados y las marcas de esa línea. Para los estimados hace lo mismo con el plan del año en curso,
  poniendo antes las cifras del escenario en el lugar del forecast.
- El navegador (`services/soMovil.ts`) arma las filas: sumas, cumplimiento y variación sobre los meses en que la cifra existe, ritmos y
  promedio sin atípicos; decide qué celda tiene contenido (cada revisión desde su trimestre) y la escribe con el formato numérico del
  libro.
- `pages/TablaSoMovil.tsx` dibuja cada tabla con sus colores (tokens `--color-somovil-*` de `src/index.css`); `pages/useInformeEditable.tsx` lleva los
  filtros, el plan y la edición, compartidos con la [Gráfica](grafica.md); `pages/SoMovilPage.tsx` arma la página.
- `pages/plantillaSoMovil.ts` guarda el formato del libro extraído celda por celda (clases de Tailwind por celda, anchos, altos, textos
  fijos y celdas combinadas), sin cifras. Si el libro cambia de formato, ese archivo se vuelve a extraer.
- El API entrega todas las revisiones y `revision_visible`, la que se dibuja en el bloque de revisión del libro.
- El plan es el mismo de la cuadrícula: un proveedor de React (`PlanesProvider`, alrededor del layout) lo guarda por contexto, de modo
  que lo guardado aquí aparece en `/planeacion` y viceversa; lo no guardado se descarta al salir de la pantalla, salvo hacia la Gráfica. Lo guardado se carga
  al abrir la aplicación.
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`. Un mercado que no es de la línea, o una marca
  que no es del mercado, responde 400.

## Datos

Usa las columnas `mercado_real`, `mercado_fcst`, `mercado_ppto` y `mercado_rev1` a `mercado_rev4`, y las mismas con el
prefijo `evacuacion_`, de la base plana de `scripts/datos_demo.py`. Una base generada antes de existir las de evacuación hay que
volver a generarla con ese script.

## Dudas

- Planeación Tabular parte del forecast en los estimados y esta pantalla, del escenario. Lo digitado coincide en ambas, pero lo que se calcula
  a partir de ello puede diferir: si solo se digita el mercado, la evacuación usa la participación del escenario aquí y la del forecast allá.
- RN-87 (contra qué columna se compara cada una), RN-88 (Cump. % contra la revisión vigente) y RN-89 (qué revisión se ve según el corte)
  son supuestos por validar con el negocio.
