---
id: PAN-11
nombre: Gráfica
tipo: proceso
ruta: /grafica
roles: [Planner]
modelo: MOD-01
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-11 · Gráfica

**Objetivo:** planear el mercado y la participación del año siguiente sobre la gráfica de Mercados TQ, con los reales, el presupuesto, los competidores y las tendencias a la vista.
**Fuera de alcance:** las tablas de TACC, crecimientos y pendientes de la presentación; arrastrar barras u objetivos con el ratón; editar el año en curso; exportar a PowerPoint; los niveles laboratorio y segmento.
**Quién lo usa:** el Planner, durante el ciclo de presupuesto y en cada revisión trimestral.

- **RN-114** 🟩 La gráfica edita el mismo plan de PAN-01 y PAN-09, con sus reglas: solo el año siguiente (RN-86), el mercado con un mercado filtrado (RN-80), y la participación con una marca (RN-109). La evacuación no se muestra ni se digita aquí: es el resultado de mercado × participación y se ve en PAN-09.
- **RN-115** 🟩 La gráfica conserva los colores, las series, el orden de las filas y la tabla alineada de la presentación «Gráficas Mercados TQ».

## Filtros

**Qué ve:** Escenario, País, Tipo venta, Línea, Mercado y Marca en una fila.
**Filtros:**
- Escenario: selección simple entre PPTO, 1RA. REV., 2DA. REV., 3RA. REV. y 4TA. REV.; predeterminado PPTO, compartido con PAN-09 (RN-121). Afecta las barras y los objetivos azules.
- País, Tipo venta, Línea, Mercado y Marca: los de PAN-09, con sus predeterminados y dependencias, y compartidos con ella (RN-121).
**Captura:** `planeacion-grafica-filtros`

- **RN-121** 🟩 Los filtros son una sola selección para la Gráfica, SO Móvil, la Tabla y Viabilidad: elegir país, tipo venta, línea, mercado o marca en una lo cambia en las otras. El escenario se comparte entre la Gráfica, SO Móvil y Viabilidad: la Tabla no lo tiene, porque su cálculo parte del forecast; el año solo se elige en la Tabla. Al abrir o recargar la aplicación vuelven los predeterminados.
- **CA-11-10** Abre la Gráfica → quedan elegidos el primer país, la primera línea, su primer mercado y la primera marca TQ de ese mercado.
- **CA-11-09** Elige «2DA. REV.» en SO Móvil y abre la Gráfica → la Gráfica muestra «2DA. REV.»; al recargar, ambas abren en PPTO.
- **CA-11-15** Elige línea, mercado y marca en SO Móvil y abre la Gráfica o la Tabla → muestran los mismos, y al revés.

## Gráfica y tabla

**Qué ve:** a la izquierda siete años, un espacio y treinta meses, de julio del año anterior a diciembre del siguiente. En el eje MCDO, barras del mercado: real gris, presupuesto rosado y escenario azul. En el eje SOM, una línea por marca (las de TQ en rojo), la Vta Normalizada verde punteada y los objetivos en rombos, rojo el presupuesto y azul el escenario. Dos tendencias punteadas del mercado: negra de corto plazo y gris de largo plazo. Debajo, la tabla con las mismas series, cada columna bajo su mes.
**Qué puede hacer:**
1. Filtra un mercado y, para la participación, una marca.
2. Digita la cifra de un mes del año siguiente en la tabla y confirma con Enter, que abre el mes siguiente; la gráfica se redibuja (RN-92). También copia y pega cifras entre celdas (RN-132).
3. Borra una cifra digitada para volver al forecast.
4. Guarda o deshace como en PAN-09 (RN-93, RN-94, RN-101).
5. Enciende o apaga «Visualizar forecast» para comparar el plan con el forecast (RN-138).
**Indicadores:** IND-01, IND-02 e IND-03 en barras, líneas y tabla; IND-18 en línea y tabla; IND-19 en líneas.
**Escribe:** el plan del mes en el motor de PAN-01; al guardar, el plan en la base de datos con quién y cuándo.
**Si falla:**
- Cifra negativa o que no es un número → la celda queda en rojo y no se guarda; no deja rastro.
- El motor rechaza la cifra → se muestra su motivo y el plan queda como estaba; no deja rastro.
**Captura:** `planeacion-grafica-informe`

- **RN-116** 🟩 Las columnas de año muestran el promedio mensual del mercado y la participación como Σ evacuación ÷ Σ mercado del año. El año en curso suma el real y, en los meses abiertos, la cifra digitada en SO Móvil o Planeación Tabular y, si no hay, el escenario (RN-130); su barra es azul. Los estimados se ven aquí, pero no se digitan.
- **RN-117** 🟩 El mercado se muestra y se digita en miles de la unidad de la fuente (miles de millones de pesos para Colombia) con un decimal, y la participación en puntos sin el signo %.
- **RN-118** 🟩 Se ven diez marcas: todas las de TQ y los competidores de mayor participación en los últimos 12 meses, de mayor a menor; las demás van en «Resto de Competidores».
- **RN-119** 🟩 Cada revisión se ve desde el primer mes de su trimestre; el escenario PPTO, solo en el año siguiente.
- **RN-122** 🟩 Las dos filas que se planean llevan de fondo el tono claro de su variable en SO Móvil: mercado azul y participación rosado. Lo que está sin guardar se ve en amarillo.
- **RN-123** 🟩 La gráfica aprovecha el alto libre de la pantalla: crece con ella y la tabla queda debajo; en pantallas bajas conserva un alto mínimo y la página se desplaza.
- **RN-120** 🟩 La fila «Mcdo» queda vacía después del cierre — porque la presentación repite ahí la cifra de la revisión.
- **RN-138** 🟩 «Visualizar forecast», apagado al abrir la aplicación y conservado al cambiar de pantalla, agrega el forecast del mercado (barras naranjas) y de la participación de la marca elegida o del total TQ (rombos naranja oscuro), en los meses sin real y en el año siguiente. Es el forecast original: no cambia con lo digitado. Mientras se ve, la tabla lo muestra en dos filas al final, que no se digitan.

**Insumo:** datos sintéticos con real hasta octubre de 2026.
- **CA-11-01** Abre la pantalla → siete años, un espacio y los meses de jul-25 a dic-27, con cada columna de la tabla bajo su barra.
- **CA-11-02** Doce marcas en el mercado → la tabla lista diez de mayor a menor participación y suma las demás en «Resto de Competidores».
- **CA-11-03** Escenario «4TA. REV.» → muestra «Mcdo IV Rev» desde oct-26, y el real termina en oct-26.
- **CA-11-04** Mercado «(Todos)» → no se edita y se lee «Filtre un mercado para planear.»; con mercado se edita solo el mercado del año siguiente, y con marca también su participación.
- **CA-11-05** Con una marca, digita mercado 88,0 y participación 25,0 en dic-27 → las celdas quedan en amarillo y se mueven la barra y el rombo.
- **CA-11-11** Abre la pantalla → solo las filas del mercado y del objetivo de participación del escenario tienen fondo de color; una cifra digitada se ve en amarillo.
- **CA-11-12** Abre la pantalla → la tabla no tiene filas de evacuación.
- **CA-11-16** En SO Móvil digita noviembre de 2026 y abre la Gráfica con «4TA. REV.» → nov-26 del escenario muestra esa cifra, el promedio de 2026 cambia y el PPTO 2026 no.
- **CA-11-17** Digita enero y presiona Enter → se abre febrero, a la derecha; la flecha abajo pasa del mercado a la participación del mismo mes.
- **CA-11-18** Copia una celda con Ctrl+C, pega en otra con Ctrl+V y presiona Enter → la segunda queda con esa cifra.
- **CA-11-13** Agranda la ventana → la gráfica crece y la tabla baja, sin que aparezca desplazamiento vertical.
- **CA-11-06** Compara con la presentación → cada serie usa su mismo color y forma.
- **CA-11-07** Digita «-5» → la celda queda en rojo y el plan no cambia.
- **CA-11-08** Guarda mercado 88,0 en dic-27 → SO Móvil muestra 88.000 en diciembre de la Nueva Proyección y, con participación 25,0, una evacuación de 22.000.
- **CA-11-14** Digita una cifra en SO Móvil y, sin guardar, abre la Gráfica → no hay aviso, la cifra sigue en amarillo y cuenta en «Guardar (N)»; al volver sigue igual y se guarda desde cualquiera de las dos. Ir a otra pantalla sí avisa (RN-101).
- **CA-11-19** Enciende «Visualizar forecast» → aparecen las barras y los rombos de nov-26 a dic-27 y de «Año 2027», sin mover lo demás, y sus dos filas en la tabla; al apagarlo desaparecen.
- **CA-11-20** Enciende «Visualizar forecast» → en un segundo las barras suben desde la base y los rombos aparecen de izquierda a derecha y las filas de la tabla se hacen visibles poco a poco; al apagarlo, en otro segundo ocurre lo contrario; digitar una cifra no repite la entrada, y no hay animación si el sistema pide reducir el movimiento.
- **CA-11-21** Pasa el cursor sobre un mes → el recuadro se ve completo y lista solo las series con cifra en ese mes.

## Lo que no hace

- No muestra cifras por laboratorio: los datos llegan a marca y mercado.
- No reparte una cifra entre mercados ni marcas.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-28 | Versión inicial desde la presentación «Gráficas Mercados TQ» | Pedido del Planner | — | Líder del proyecto |
| 0.2 | 2026-12-28 | RN-121 y CA-11-09: escenario compartido con SO Móvil, predeterminado PPTO; CA-11-03 ajustado | Pedido del Planner | — | Líder del proyecto |
| 0.3 | 2026-12-28 | Abre con el primer mercado y la primera marca elegidos (CA-11-10) | Pedido del Planner | — | Líder del proyecto |
| 0.4 | 2026-12-28 | RN-122 y CA-11-11: fondo de color en las filas que se planean | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-28 | La evacuación sale de la Gráfica y queda como resultado en SO Móvil: RN-114, RN-122, CA-11-04 y CA-11-11 ajustados; CA-11-12. RN-123 y CA-11-13: la gráfica llena el alto de la pantalla | Pedido del Planner | — | Líder del proyecto |
| 0.6 | 2026-12-28 | RN-121: todos los filtros compartidos con SO Móvil; paso entre las dos sin guardar: CA-11-14 y CA-11-15 | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-28 | RN-116 y CA-11-16: la Gráfica muestra los estimados digitados | Pedido del Planner | — | Líder del proyecto |
| 0.8 | 2026-12-28 | Digitar con el teclado como en Excel (RN-132): CA-11-17 y CA-11-18 | Pedido del Planner | — | Líder del proyecto |
| 0.9 | 2026-12-28 | «Planeación Tabla» pasa a llamarse «Planeación Tabular» | Pedido del Planner | — | Líder del proyecto |
| 0.10 | 2026-12-28 | «Visualizar forecast» en la gráfica: RN-138, CA-11-19 y CA-11-20 | Pedido del Planner | — | Líder del proyecto |
| 0.11 | 2026-12-28 | RN-138, CA-11-19 y CA-11-20: filas del forecast en la tabla, rombos naranja oscuro y transición también al apagarlo | Pedido del Planner | — | Líder del proyecto |
| 0.12 | 2026-12-28 | CA-11-21: el recuadro del cursor se ve completo. CA-11-20: las filas del forecast se desvanecen | Pedido del Planner | — | Líder del proyecto |
| 0.13 | 2026-12-28 | RN-121 y CA-11-15: la Tabla comparte los filtros | Pedido del Planner | — | Líder del proyecto |
| 0.14 | 2026-12-29 | RN-138: «Visualizar forecast» se conserva al cambiar de pantalla y se maneja por voz (RN-144) | Pedido del Planner | — | Líder del proyecto |
| 0.15 | 2026-12-30 | RN-121 incluye Viabilidad (PAN-12) | Pedido del Planner | — | Líder del proyecto |
