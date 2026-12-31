---
id: PAN-09
nombre: SO Móvil
tipo: proceso
ruta: /so-movil
roles: [Planner]
modelo: MOD-01
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-09 · SO Móvil

**Objetivo:** ver el mercado de un nivel de producto y geografía con cinco años de historia, el año en curso, las revisiones y los presupuestos siguientes en el formato del informe «SO MOVIL», con la evacuación y la participación de TQ debajo, y digitar la Nueva Proyección de los meses estimados del año en curso y del año siguiente: el mercado, la evacuación o la participación.
**Fuera de alcance:** las columnas y filas que el libro tiene ocultas; editar en niveles agregados (línea, total o todas las marcas); digitar trimestres, acumulados o totales; cobertura y colocación (PAN-01); crear, copiar o congelar versiones (PAN-05).
**Quién lo usa:** el Planner, durante el ciclo de presupuesto y en cada revisión trimestral.

- **RN-79** 🟩 Lo que el Planner digita en la Nueva Proyección es el plan de mercado del mismo motor de PAN-01: la cuadrícula y los dashboards lo muestran sin pasos adicionales.
- **RN-80** 🟩 La Nueva Proyección solo se edita cuando el filtro llega a un único mercado (país × tipo venta × mercado), el grano donde se guarda el mercado (IND-01); en niveles agregados el informe es de solo lectura — porque repartir entre mercados exigiría una regla que el negocio no ha definido.
- **RN-81** 🟩 Los meses de la Nueva Proyección del año siguiente arrancan con el forecast vigente.
- **RN-109** 🟩 La evacuación y la participación se digitan por marca TQ, el grano en que las guarda el motor; con «(Todas)» se ve el total TQ del nivel filtrado en solo lectura — porque repartir un total entre marcas exigiría una regla que el negocio no ha definido.
- **RN-110** 🟩 En un mes manda la última digitada entre evacuación y participación, y la otra se calcula. Si cambia el mercado, se mantiene la digitada.
- **RN-111** 🟩 En la evacuación, los trimestres, acumulados y total año suman los meses, como en el mercado. En la participación, todo período y todo nivel agregado es Σ evacuación ÷ Σ mercado de los meses que tienen ambas cifras (IND-02), nunca una suma ni un promedio de porcentajes.
- **RN-86** 🟩 Se digitan los meses estimados del año en curso (RN-126) y el año siguiente; los meses con real son de lectura.
- **RN-130** 🟩 El estimado digitado es uno solo y se ve en todos los escenarios. Un mes estimado sin cifra digitada muestra la del escenario elegido, y al borrar la cifra vuelve a ella.
- **RN-131** 🟩 El real manda: cuando llega el real de un mes, reemplaza lo digitado. La cifra digitada queda guardada y solo reaparece si el corte retrocede — porque los estimados se van repisando con el dato real.
- **RN-172** 🟩 Un plan solo se guarda si su país, su línea y su tipo de venta están en los datos de mercados — porque un plan suelto no se podría calcular.
- **RN-132** 🟩 En SO Móvil y la Gráfica se digita con el teclado como en Excel: Enter confirma y abre el mes siguiente (Shift+Enter, el anterior), las flechas pasan a la celda vecina y Ctrl+C y Ctrl+V copian la cifra de una celda a otra, tal como se ve — porque el Planner digita muchos meses seguidos.

## Filtros

**Qué ve:** el encabezado del libro: el título «MERCADO POSICIÓN UN (MILLONES DE PESOS) - <escenario>» y los recuadros PAÍS, MERCADO, MARCA y TIPO VENTA, con cada lista desplegable en el lugar del valor; MERCADO lleva la línea y el mercado.
**Filtros:** todos compartidos con la Gráfica y, menos el escenario, con la Tabla (RN-121).
- Escenario: selección simple entre PPTO, 1RA. REV., 2DA. REV., 3RA. REV. y 4TA. REV.; predeterminado PPTO. Afecta la Nueva Proyección del año en curso (RN-84).
- País: selección simple; predeterminado el primero de la lista.
- Tipo venta: selección simple; predeterminado Comercial.
- Línea: selección simple con «(Todas)»; predeterminado la primera línea.
- Mercado: selección simple con «(Todos)», limitada a la línea; al abrir, el primero de la línea. Cambiar país o línea lo devuelve a «(Todos)».
- Marca: selección simple con «(Todas)», con las marcas TQ del mercado elegido; sin mercado solo ofrece «(Todas)». Al abrir, la primera del mercado; si no tiene marcas TQ, «(Todas)». Cambiar país, línea o mercado la devuelve a «(Todas)». No cambia la tabla de mercado.
**Captura:** `planeacion-somovil-filtros`

**Insumo:** datos sintéticos con real hasta octubre del año en curso.
- **CA-09-22** Abre la pantalla → quedan elegidos el primer país, la primera línea, su primer mercado y la primera marca TQ de ese mercado.
- **CA-09-07** Línea «(Todas)» → cada cifra suma todos los mercados de todas las líneas del país y tipo venta.

## Informe

**Qué ve:** la hoja «SO Movil» del libro con su formato (bordes, anchos y altos al 100 %, salvo los espaciadores vacíos, angostos), los colores propios de cada tabla y la columna de meses entre los históricos y el PPTO. En filas, los meses, cada trimestre con su % ∆, los acumulados de 6 y 9 meses y el total año con su % ∆; debajo, los ritmos.
Son tres tablas con las mismas filas y columnas, una debajo de otra: Mercado (azul petróleo), Participación o SOM (vinotinto) y Evacuación (magenta). Cada una usa un tono oscuro en encabezados y meses, uno claro en los meses de los escenarios y uno medio en sus trimestres. Las dos últimas repiten los filtros como texto.
Columnas visibles, en el orden del libro: año−5 a año−1 (real); PPTO del año; la revisión visible (PTE. AÑO) con su Cump. % contra el PPTO y su APROX. (PROX. AÑO); REAL del año con Cump. % contra el PPTO, % ∆ contra el año anterior y Cump. % contra la revisión vigente; PPTO año+1; Nueva Proyección (año, año+1); Proyección Pronóstico (año, año+1).
**Indicadores:** IND-01, IND-03 e IND-02 en las cifras de cada tabla, IND-14 en Cump. %, IND-15 en % ∆, en tabla.
**Captura:** `planeacion-somovil-informe`

- **RN-82** retirado
- **RN-83** 🟩 Lo que el libro tiene oculto no se muestra: las otras revisiones, el PPTO año+2, la Nueva Proyección año+2, el año móvil, las tendencias y los límites de los ritmos.
- **RN-96** 🟩 El MOCK planea el presupuesto del año siguiente (2027): la Proyección Pronóstico no muestra el año+2 y los datos sintéticos llegan hasta diciembre del año siguiente — porque 2028 no se planea en este ciclo.
- **RN-84** 🟩 La Nueva Proyección del año en curso muestra el real en los meses cerrados y, en los abiertos, la cifra digitada o, si no hay, la del escenario elegido (PPTO o la revisión) (RN-130). La del año+1 es el plan de mercado (RN-79, RN-81).
- **RN-89** 🟨 Supuesto: se ve una sola revisión, la siguiente al último trimestre cerrado (corte hasta febrero la 1RA., de marzo a mayo la 2DA., de junio a agosto la 3RA., desde septiembre la 4TA.), en el bloque fijo del libro — porque cada revisión trae cifras desde el trimestre siguiente a su elaboración y con corte en septiembre el libro muestra la 4TA.
- **RN-90** 🟩 Formatos del libro: una cifra sin dato se muestra 0; un Cump. % o un ritmo sin dato queda en blanco; el % ∆ se escribe «10,5% ∆» con un decimal como máximo; el Cump. % sin decimales y el ritmo con un decimal; toda cifra va alineada a la derecha. Las columnas espaciadoras vacías entre bloques se angostan para no abrir huecos. La fuente es la de la aplicación.
- **RN-91** 🟩 Los títulos de la Nueva Proyección y el Pronóstico siguen el escenario como en el libro: con PPTO, «REAL» del año y «PPTO» de los siguientes; con una revisión, «PTE. AÑO» de esa revisión y su «PROX. AÑO».
- **RN-112** 🟩 El % ∆ y el Cump. % de la participación son relativos: de 10 % a 11 % es 10 % ∆, no un punto porcentual.
- **RN-113** 🟩 Una participación sin mercado o sin evacuación queda en blanco; las demás llevan un decimal y no muestran el símbolo %: 25,2 % se escribe 25,2.
- **RN-124** 🟩 En la Nueva Proyección, los meses y trimestres con todos sus meses en real van en fondo blanco con el marco gris de los reales históricos, igual que sus acumulados; los estimados y el año siguiente conservan el color de su tabla — porque el color señala lo que todavía no ocurre.
- **RN-85** 🟩 En el MOCK las revisiones 1RA. a 4TA. y sus APROX. son datos sintéticos de solo lectura, hasta que PAN-05 cree versiones reales.
- **RN-87** 🟨 Supuesto: cada columna se compara (% ∆ y año móvil) así: los años y las revisiones del año contra el año anterior; cada APROX. contra su revisión; el PPTO año+1 contra la Nueva Proyección del año; el PPTO año+2 contra el PPTO año+1; la Nueva Proyección y el Pronóstico contra la columna anterior de su bloque — porque el libro compara el PPTO año+1 contra el real del año, que aún no tiene noviembre ni diciembre.
- **RN-88** 🟨 Supuesto: el Cump. % (Rev.N) del REAL compara contra la revisión vigente según el mes de corte (hasta marzo la 1RA., hasta junio la 2DA., hasta septiembre la 3RA., después la 4TA.) — porque el libro rotula la revisión vigente pero su fórmula siempre usa la 1RA. REV.

**Insumo:** datos sintéticos con real hasta octubre de 2026.
- **CA-09-04** Escenario «2DA. REV.» → la Nueva Proyección 2026 muestra el real de enero a octubre y la 2DA. REV. en noviembre y diciembre.
- **CA-09-23** Corte en octubre → en la Nueva Proyección 2026, enero a octubre y los trimestres 1 a 3 van en blanco y con marco, como los años anteriores; noviembre, diciembre, el trimestre 4 y todo 2027 conservan el color.
- **CA-09-20** Participación de un trimestre, de 6 o 9 meses o del año → es la evacuación del período dividida entre el mercado del mismo período.
- **CA-09-08** Corte en octubre → el Cump. % del REAL se rotula «(Rev.4)» y compara contra la 4TA. REV.
- **CA-09-09** Corte en octubre → el bloque de revisión muestra «4TA. REV.» con cifras de octubre a diciembre y su Cump. % solo en 4 TRIM y TOTAL AÑO.
- **CA-09-10** Escenario «2DA. REV.» → la Nueva Proyección se titula «2DA. REV. / PTE. AÑO» y «2DA. APROX. / PROX. AÑO».

## Nueva Proyección

**Qué ve:** la Nueva Proyección de los meses estimados del año en curso y del año siguiente editable cuando hay un mercado filtrado, con los meses sin guardar en amarillo claro, cuántos meses están fijados y el mes de corte; los trimestres, totales, % ∆ y ritmos se recalculan al instante. Arriba, «Guardar (N)» con los cambios pendientes y «Deshacer».
**Qué puede hacer:**
1. Filtra hasta un mercado y, para digitar evacuación o participación, hasta una marca.
2. Digita la cifra de un mes estimado o del año siguiente y confirma con Enter, que abre el mes siguiente; también copia y pega cifras entre celdas (RN-92, RN-132).
3. Borra una cifra digitada para volver a la inicial (el escenario en el año en curso, el forecast en el siguiente); borrar una que no se digitó no cambia nada.
4. Presiona «Deshacer» para descartar todas las cifras sin guardar y volver a lo guardado, con los mismos filtros (RN-94).
5. Presiona «Guardar» para guardar los cambios pendientes del plan (RN-93).
6. Cambia de filtro o de pantalla con cambios sin guardar: confirma si los descarta; a la Gráfica y a la Tabla pasa sin aviso y sin perderlos (RN-101).
**Escribe:** el plan de mercado del mes en el motor de PAN-01 (RN-79); al guardar, el plan en la base de datos con quién y cuándo (RN-93).
**Si falla:**
- Cifra negativa o que no es un número → la celda queda en rojo y no se guarda; no deja rastro.
- El mes recibió su real con la pantalla abierta → se lee que está cerrado, la cifra se descarta y la celda muestra el real.
- El motor rechaza la cifra → se muestra su motivo y el plan queda como estaba; no deja rastro.
- El país, la línea o el tipo de venta no está en los datos de mercados (RN-172) → se lee el motivo y no se guarda ninguno de los planes enviados.
- Otro Planner guardó el mismo plan antes → se lee que el plan cambió y que debe recargar; no se guarda nada y lo digitado sigue en amarillo (RN-95).
**Captura:** `planeacion-somovil-proyeccion`

**Insumo:** mercado «Dolor y fiebre» de Analgésicos, Colombia, Comercial.
- **CA-09-01** Mercado «(Todos)» → las celdas no se editan y se lee «Filtre un mercado para planear.»
- **CA-09-17** Mercado elegido y marca «(Todas)» → evacuación y participación muestran el total TQ y no se editan; el mercado sí.
- **CA-09-18** Con una marca, digita 25,5 en la participación de enero → la celda muestra 25,5 en amarillo y la evacuación de enero es el 25,5 % del mercado.
- **CA-09-19** Digita la evacuación de un mes que tenía participación digitada → manda la evacuación, la participación se calcula y deja el amarillo; si cambia el mercado, la evacuación se mantiene.
- **CA-09-21** Con una marca elegida, cambia el mercado → la marca vuelve a «(Todas)».
- **CA-09-02** Sin cifras digitadas → la Nueva Proyección del año siguiente es igual al forecast.
- **CA-09-03** Digita 99.999 en enero del año siguiente → la celda muestra 99.999 y el total año cambia; al guardar, la cuadrícula de PAN-01 de ese año muestra 99.999 en el mercado.
- **CA-09-24** Corte en octubre; digita noviembre de 2026 → la celda queda en amarillo, el trimestre 4 y el total de 2026 cambian y 2027 no; al guardar, Planeación Tabular de 2026 muestra la misma cifra y cambiar de escenario la conserva. Enero a octubre no se editan.
- **CA-09-25** Con una marca, digita la participación de noviembre de 2026 → la evacuación de noviembre es esa parte del mercado.
- **CA-09-26** Borra la cifra de noviembre de 2026 → vuelve a la del escenario elegido.
- **CA-09-27** Llega el real de un mes con un estimado guardado → se ve el real y la celda deja de editarse; las demás cifras digitadas siguen.
- **CA-09-28** El corte avanza con la pantalla abierta y se digita un mes ya cerrado → se lee «está cerrado», no queda nada por guardar y la celda muestra el real.
- **CA-09-29** Digita marzo y presiona Enter → marzo queda confirmado y se abre abril, sin pasar por el trimestre; con Shift+Enter vuelve al mes anterior y en diciembre se detiene.
- **CA-09-30** Con una celda abierta sin cambios, presiona una flecha → se abre la celda editable vecina; si ya cambió el texto, izquierda y derecha mueven el cursor y arriba y abajo confirman y pasan.
- **CA-09-31** Copia una celda con Ctrl+C, pega en otra con Ctrl+V y presiona Enter → la segunda queda con esa cifra.
- **CA-09-32** Digita varios meses seguidos sin esperar el recálculo → todas las cifras quedan y «Guardar» las incluye; si una se rechaza, su motivo sigue a la vista y las demás quedan.
- **CA-09-33** Una celda abierta se recalcula y se sale sin cambiarla → no queda fijada.
- **CA-09-05** Digita «-5» → la celda queda en rojo y el plan no cambia.
- **CA-09-06** Borra la cifra de enero → enero vuelve al forecast y se lee «0 mes(es) fijado(s)».
- **CA-09-11** Digita 999 en enero del año siguiente → la celda queda en amarillo claro y se lee «Guardar (1)».
- **CA-09-12** Digita 999 en enero y guarda → la celda deja el amarillo y, al volver a abrir la aplicación, enero muestra 999.
- **CA-09-13** Guarda enero, digita febrero y marzo y presiona «Deshacer» una vez → febrero y marzo vuelven al forecast, enero queda y «Deshacer» se deshabilita.
- **CA-09-14** Otro Planner guardó el mismo plan antes → «Guardar» muestra que el plan cambió y que debe recargar, y enero sigue en amarillo.
- **CA-09-15** Digita enero y cambia el mercado → se lee «Si no guarda, lo que hizo en esta pantalla se perderá»; con «Seguir editando» el mercado no cambia y enero sigue en amarillo, y con «Continuar sin guardar» cambia el mercado sin cambios pendientes.
- **CA-09-16** Digita enero y va a Inicio desde el menú → se lee el mismo aviso; con «Continuar sin guardar» abre Inicio y la cifra de enero se pierde.
- **CA-09-34** Digita enero y va a la Tabla desde el menú → no hay aviso, tiene los mismos filtros y se lee «Guardar (1)».
- **CA-09-35** Línea «(Todas)» y un mercado que está en dos líneas → se ve la suma, las celdas no se editan y se lee que elija la línea; al elegirla se ve su parte y se edita.

## Ritmos históricos

**Qué ve:** las filas «RITMOS HISTORICOS TRIMESTRALES» del libro: el ritmo de cada trimestre (IND-16) bajo cada columna de cifras y el PROM 5 AÑOS sin atípicos (IND-17) en la columna de meses, en las tablas de mercado y evacuación.
**Indicadores:** IND-16 e IND-17 en tabla.
**Captura:** `planeacion-somovil-ritmos`

## Lo que no hace

- No muestra ritmos de la participación.
- No reparte una cifra entre mercados ni marcas.
- No convierte moneda: el título dice millones de pesos para Colombia y miles de dólares para los demás países, como el libro, pero las cifras sintéticas no cambian.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el informe «SO MOVIL» del libro de presupuesto de mercados | Viabilidad con el Planner | — | Líder del proyecto |
| 0.2 | 2026-12-05 | RN-82, RN-83, RN-85 y RN-86 🟩; RN-84 con el comportamiento por año; RN-87 y RN-88 supuestos; CA-09-01 a CA-09-08; pasa a mock | Respuestas del Planner y MOCK iteración 1 | — | Líder del proyecto |
| 0.3 | 2026-12-05 | Formato idéntico al libro; RN-82 retirado; RN-83 y RN-84 con lo oculto en el libro; RN-89 supuesto; RN-90 y RN-91; CA-09-09 y CA-09-10 | Revisión del Planner contra el libro | — | Líder del proyecto |
| 0.4 | 2026-12-05 | RN-90: cifras a la derecha y espaciadores angostos | Revisión del Planner del formato | — | Líder del proyecto |
| 0.5 | 2026-12-05 | Encabezado sin ENTIDAD ni EVACUACIÓN; Guardar y Deshacer (RN-92 a RN-95) y CA-09-11 a CA-09-14 | Pedido del Planner | — | Líder del proyecto |
| 0.6 | 2026-12-05 | RN-96: sin año+2 en el Pronóstico ni en los datos sintéticos | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-05 | «Deshacer» vuelve a lo guardado de una vez (RN-94); aviso al cambiar de filtro o pantalla (RN-101); CA-09-03 y CA-09-13 ajustados; CA-09-15 y CA-09-16 | Pedido del Planner | — | Líder del proyecto |
| 0.8 | 2026-12-28 | Evacuación y participación por marca, filtro Marca y un color por tabla: RN-109 a RN-113 y CA-09-17 a CA-09-21 | Pedido del Planner | — | Líder del proyecto |
| 0.9 | 2026-12-28 | Colores y orden de las tres tablas (Mercado, SOM, Evacuación) definidos por el Planner; la participación sin el símbolo % (RN-113) | Pedido del Planner | — | Líder del proyecto |
| 0.10 | 2026-12-28 | El escenario se comparte con la Gráfica (RN-121) | Pedido del Planner | — | Líder del proyecto |
| 0.11 | 2026-12-28 | Abre con el primer mercado y la primera marca elegidos (CA-09-22) | Pedido del Planner | — | Líder del proyecto |
| 0.12 | 2026-12-28 | Todos los filtros compartidos con la Gráfica (RN-121) y paso a ella sin guardar (RN-101) | Pedido del Planner | — | Líder del proyecto |
| 0.13 | 2026-12-28 | RN-124 y CA-09-23: reales de la Nueva Proyección en fondo blanco | Pedido del Planner | — | Líder del proyecto |
| 0.14 | 2026-12-28 | RN-124: los reales de la Nueva Proyección conservan el marco de los históricos | Pedido del Planner | — | Líder del proyecto |
| 0.15 | 2026-12-28 | Los meses estimados del año en curso se digitan: RN-84 y RN-86 ajustados; RN-130, RN-131 y CA-09-24 a CA-09-28 | Pedido del Planner | — | Líder del proyecto |
| 0.16 | 2026-12-28 | Digitar con el teclado como en Excel: RN-132 y CA-09-29 a CA-09-33 | Pedido del Planner | — | Líder del proyecto |
| 0.17 | 2026-12-28 | «Planeación Tabla» pasa a llamarse «Planeación Tabular» | Pedido del Planner | — | Líder del proyecto |
| 0.18 | 2026-12-28 | Filtros compartidos también con la Tabla (RN-121) y paso a ella sin guardar (RN-101); CA-09-16 ajustado y CA-09-34 | Pedido del Planner | — | Líder del proyecto |
| 0.19 | 2026-12-31 | Mercado en varias líneas (RN-166): CA-09-35 | Decisión del negocio (ADR 0010) | — | Líder del proyecto |
| 0.20 | 2026-12-31 | RN-172: el plan se relaciona con los datos de mercados | Pedido del usuario | — | Líder del proyecto |
