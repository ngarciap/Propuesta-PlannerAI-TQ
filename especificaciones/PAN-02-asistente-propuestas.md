---
id: PAN-02
nombre: Asistente y propuestas
tipo: proceso
ruta: /
roles: [Planner]
modelo: MOD-03
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.API/modules/asistente, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-02 · Asistente y propuestas

**Objetivo:** que el Planner pregunte, pida análisis y dé instrucciones de modelo por chat o voz, y que lo pedido quede en el plan como pendiente hasta «Guardar», sin ingresar dato a dato.
**Fuera de alcance:** que el asistente guarde en la base: solo lo hace el Planner con «Guardar» (RN-32).
**Quién lo usa:** el Planner, desde cualquier pantalla, en el panel lateral del asistente o hablando sin abrirlo.

- **RN-50** 🟩 La conversación es en español, por chat y por voz, con la transcripción visible.
- **RN-51** 🟩 El asistente responde preguntas sobre las variables con conclusiones escritas y, si aplica, un dashboard (PAN-03).
- **RN-52** 🟩 El asistente sugiere participación, cobertura o método de distribución con su razonamiento y los datos que lo soportan.
- **RN-53** 🟩 Instrucciones de modelo («fija estas 3 marcas y reparte el resto por peso histórico») se traducen a operaciones del motor y se aplican como pendientes (RN-103).
- **RN-54** 🟩 Si el plan cambió mientras el asistente respondía, o ya no es el que se ve, lo pedido no se aplica solo: queda como propuesta con el antes y el después por variable, y el Planner la aprueba o la rechaza — porque se simuló sobre un plan que ya no es el mismo.
- **RN-55** 🟩 Varias propuestas pendientes sobre las mismas celdas se muestran como conflicto y el Planner elige cuál prevalece.
- **RN-56** 🟩 El asistente explica el forecast en lenguaje no técnico y señala qué supuesto tendría que cambiar para llegar a la cifra del Planner.
- **RN-57** 🟩 Al fijar una participación, el asistente muestra la viabilidad (IND-13) y alerta si luce poco alcanzable; la alerta no impide aplicarla. La evaluación completa del plan está en PAN-12.
- **RN-58** 🟩 Una propuesta aplicada se puede revertir y restaura los valores anteriores.
- **RN-97** 🟩 Un Orquestador, que es un agente de IA, entiende cada mensaje y lo delega: al Analista si es una pregunta o un análisis, al Planificador si cambia el plan, o a los dos si pide ambas cosas. Cada agente elige entre sus propias herramientas y el Analista no tiene ninguna que cambie el plan. El chat muestra qué agente actuó y con qué herramienta.
- **RN-98** 🟩 El asistente vive en un panel lateral derecho que el Planner abre y cierra con «Escribir», en el botón junto a la campana (RN-143), en cualquier pantalla; la conversación (RN-148), las propuestas y los gráficos fijados se conservan al cambiar de pantalla y la aplicación recuerda si el panel quedó abierto.
- **RN-99** 🟩 El asistente trabaja sobre el plan de la pantalla: en Planeación el contexto elegido con el mercado filtrado, en SO Móvil y la Gráfica el del mercado filtrado (año siguiente) y en las demás el último usado, siempre visible arriba del chat. Lo que pide entra al plan como pendiente hasta Guardar (RN-92).
- **RN-102** 🟩 El Planner fija por chat, en lenguaje libre, cifras de mercado, participación, evacuación o cobertura en uno o más meses («pon 1.200 en marzo para Dolor y fiebre», «la evacuación de Marca C en 500 en abril»). El asistente trabaja únicamente sobre lo que el Planner ve: el país, la línea, el tipo de venta, el año y, el mercado filtrado (que no necesita nombrar). Si pide otro filtro, lo dice y no cambia nada. Si falta el mercado o la marca y hay varios, lo pregunta con sus opciones, aunque el modelo lo haya supuesto. Una cifra sin variable es del mercado. Solo con datos sintéticos — porque RN-41 sigue abierta.
- **RN-103** 🟩 Todo cambio que el Planner pide al asistente entra al plan al instante como pendiente, en amarillo y sin tabla de impacto (RN-92); el chat dice en una línea qué quedó y ofrece «Revertir». Si la simulación no es válida (p. ej. un mes cerrado) no se aplica y se lee el motivo; si un mensaje pide varios cambios y uno no se puede hacer, no se aplica ninguno. «Guardar» es la aprobación final — porque el Planner ya ve la cifra en pantalla antes de guardarla y «Deshacer» la descarta.
- **RN-104** 🟩 En SO Móvil, además de un mes, el Planner puede pedir al asistente el total de un trimestre o del año, o su crecimiento («crezca el año 8 %», «pon el crecimiento del trimestre 3 en 2 %»). El asistente reparte la cifra entre los meses abiertos del período en proporción a lo que se ve, incluidos los meses ya digitados, de modo que el total quede exacto, y lo aplica como cifras fijadas (RN-103). El crecimiento es el % ∆ del período (IND-15) frente al mismo período de la Nueva Proyección del año en curso que se ve: el escenario en pantalla con los estimados digitados (RN-87, RN-130); fuera de SO Móvil no se puede pedir — porque el escenario solo existe ahí. No admite un total menor que lo ya cerrado. Un mismo mensaje puede pedir varios períodos, cada uno con su % o su valor, y se aplican juntos; si se solapan o uno falla, no se aplica ninguno.
- **RN-133** 🟩 El Planner puede pedir «copia el forecast»: si no nombra la variable, el asistente pregunta si copia mercado, participación, evacuación, cobertura o todas. Copia el forecast vigente a los meses abiertos del plan de la pantalla —el mercado filtrado con sus marcas TQ o, sin filtro, toda la línea; o solo la marca o los meses que nombre— como cifras fijadas que reemplazan lo digitado. Se aplica al instante como pendiente, sin aprobación ni tabla de impacto y con «Revertir», igual que RN-103 — porque el Planner la revisa en pantalla antes de «Guardar». «Todas» fija mercado, evacuación y cobertura; la participación se calcula de ellas, porque participación y evacuación no se fijan a la vez. La cobertura del forecast es su colocación ÷ su evacuación. Si un total de año o trimestre ya fijado lo impide, no se copia y se lee el motivo. Después de copiar, «también el SOM» copia esa variable (RN-137).
- **RN-134** 🟩 «SOM» es la participación en cualquier instrucción al asistente — porque así la llama el Planner.
- **RN-135** 🟩 Una orden que nombra el mercado o el forecast cambia el plan (RN-102) y no responde la consulta de ese tema; una pregunta nunca cambia el plan. Las cifras se entienden en la unidad de la pantalla —millones de pesos en Colombia, miles de dólares en los demás países— y una magnitud dicha se convierte: «40 mil millones» de pesos es 40.000. «Todos los meses en X» es X en cada mes abierto, no el total del año.
- **RN-100** 🟨 Supuesto: la voz usa el reconocimiento y la síntesis del navegador (Chrome o Edge); lo dictado queda escrito para que el Planner lo revise y lo envíe (RN-34), y las respuestas se leen en voz alta si activa la lectura — porque RN-41 no ha aprobado un servicio de voz corporativo. El audio lo procesa el proveedor del navegador (Google o Microsoft), fuera de TQ: con datos reales necesita el visto bueno de seguridad.
- **RN-105** 🟨 El Planner puede conversar por voz: con «Hablar» (RN-143) el navegador escucha, la transcripción se ve en la barra de voz, al callar se envía sola como cualquier mensaje (mismas reglas que el chat escrito: RN-103), la respuesta se lee en voz alta y vuelve a escuchar. «Interrumpir» corta la lectura y «Terminar» la acaba; también termina tras dos escuchas seguidas sin voz, sin permiso de micrófono o si el mensaje falla. En este modo no hay revisión previa al envío (RN-34): lo aplicado queda pendiente hasta «Guardar» y se puede revertir — porque el Planner pidió manos libres. Mismo supuesto de RN-100: voz del navegador, solo con datos sintéticos.
- **RN-106** 🟨 Un saludo, un «¿cómo estás?», un agradecimiento o una despedida —sin ninguna petición— reciben una frase cordial y breve que recuerda en qué puede ayudar el asistente, que da el Orquestador. Si el mensaje mezcla cortesía con una petición, se atiende la petición; algo ajeno a la planeación recibe la ayuda. El modelo solo clasifica el mensaje; las frases las escribe el servidor — porque con texto libre del modelo el asistente se salía de tema y de idioma (ADR 0005).
- **RN-136** 🟩 Sin conexión con el proveedor de IA el asistente dice que no está disponible y no cambia nada — porque el Planner pidió no tener un respaldo por palabras clave. Las pantallas se siguen editando a mano.
- **RN-137** 🟩 El asistente entiende un mensaje que continúa la conversación («también el SOM», «y en abril 600», «aplícala»). Para eso recibe los últimos seis mensajes del Planner con la herramienta y los parámetros que se usaron, sin las respuestas ni las cifras calculadas del plan. Lo que dice el mensaje actual y la pantalla actual mandan sobre lo anterior.
- **RN-139** 🟩 Con «Hablar», y solo así salvo al evaluar la viabilidad (RN-157), el Planner abre pantallas y aplica filtros («llévame a la gráfica de Ecuador»). El Orquestador lo hace con una herramienta propia, solo hacia pantallas que el rol puede ver. Si lo pide por escrito, el asistente explica que se hace con «Hablar» — porque el Planner quiso que la voz fuera la única forma de recorrer la aplicación.
- **RN-140** 🟩 Al navegar solo cambian los filtros que el Planner nombra. Una marca trae su mercado y su línea; un mercado, su línea; «todas» quita el filtro. Si lo que dice no existe, coincide con varios o no quedó claro, el asistente lo pregunta con sus opciones y no se mueve. El año solo se elige en la Tabla y el escenario en la Gráfica y SO Móvil.
- **RN-141** 🟩 La voz nunca guarda ni descarta: si moverse o filtrar haría perder cambios, aparece el aviso de RN-101 y el Planner decide en la pantalla.
- **RN-142** 🟩 Sin un plan abierto, por ejemplo en Inicio, por voz se puede navegar pero no cambiar cifras ni consultar.
- **RN-143** 🟩 Al pasar el cursor, enfocar con el teclado o tocar el botón del asistente, este ofrece «Hablar» y «Escribir». «Hablar» no abre el panel: una barra pequeña muestra si escucha, piensa o habla, lo que oyó y la respuesta, con «Interrumpir», «Terminar» y «Ver en el chat». La conversación sigue al cambiar de pantalla y es la misma del chat.
- **RN-144** 🟩 Con «Hablar» el Planner también usa los controles que solo cambian lo que se ve: mostrar u ocultar el forecast de la Gráfica, elegir el dashboard de la Tabla con su marca o mercado, y volver a la cuadrícula. Si el control es de otra pantalla, la abre. «Copia el forecast» sigue cambiando el plan (RN-133) y «¿por qué el forecast da eso?», explicándolo (RN-56). El método de reparto, «mantener», «Marcas foco», «Guardar» y «Deshacer» no se manejan así — porque cambian el plan o cómo se digita.
- **RN-145** 🟩 «Forecast», «pronóstico» y «sugerido de TI» son lo mismo en cualquier instrucción al asistente: mostrarlo, quitarlo, copiarlo o explicarlo — porque así lo llama el Planner.
- **RN-146** 🟩 Con «Hablar», una misma orden puede navegar y además cambiar el plan o preguntar algo («ve a Ecuador y pon marzo en 500»). El asistente primero navega, espera a que cargue ese plan y ahí hace el resto, con las reglas de siempre (RN-103); da una sola respuesta — porque la cifra debe caer en el plan de llegada. Si el Planner cancela el cambio de filtro (RN-141), si no hay un plan abierto o si no carga en 15 segundos, no hace el resto; en los dos últimos casos lo dice. Si pide primero la cifra y luego cambiar de plan, no hace nada y pide dos órdenes; si no quedó claro qué cifra iba en el plan nuevo, navega y pide repetirla.
- **RN-147** 🟩 Si un agente pregunta un dato que falta, la respuesta del Planner le vuelve a ese agente, aunque también sea el nombre de un filtro, un gráfico o un análisis: tras «¿Qué variable?», «mercado» copia el forecast de mercado y no abre un dashboard. Si el Planner pide otra cosa, se atiende lo nuevo. Para eso el historial dice qué agente quedó esperando.
- **RN-148** 🟩 Cada conversación es un chat que se guarda en la base de datos con su dueño: un Planner solo ve, cambia y elimina los suyos. El grupo «Chats» del menú lateral los lista, el más reciente primero y con el primer mensaje como título; al elegir uno se abre en el panel sin cambiar de pantalla. «Nueva conversación», en el panel, empieza uno vacío, que no se guarda hasta su primer mensaje. Al recargar vuelve el chat que estaba abierto. La respuesta llega al chat donde se preguntó, aunque el Planner abra otro — porque el Planner pidió ordenar su interacción como en un chat conocido.
- **RN-149** 🟩 Se guardan hasta cinco chats por Planner. Al crear el sexto se borra, sin aviso y sin poder recuperarlo, el que lleva más tiempo sin mensajes; renombrar no cuenta como mensaje.
- **RN-150** 🟩 El Planner puede renombrar un chat y eliminarlo, con confirmación. Mientras un chat espera respuesta no se elimina, y durante una conversación por voz no se cambia de chat ni se crea otro.
- **RN-151** 🟩 Un chat reabierto trabaja sobre el plan que se ve (RN-99) y no guarda ni devuelve cambios del plan. Tras recargar, lo aplicado antes no se puede revertir desde el chat y lo pendiente se simula de nuevo antes de aprobarlo. Si un chat no se puede guardar, el menú lo dice y se intenta otra vez en el siguiente cambio.
- **RN-167** 🟩 Si la marca está en varios mercados y el Planner no dice cuál ni lo tiene filtrado, el asistente lo pregunta con las opciones, tanto para planear como para navegar. Al pedir un mercado que está en varias líneas no elige una: lo muestra sumado (RN-166).
- **RN-168** 🟩 El Planner puede pedir el total del mercado de la línea, o de la evacuación de la línea, de un mercado o de una marca en todos sus mercados, para un mes, un trimestre, el resto del año o el año. El asistente lo reparte entre los meses abiertos de lo que lo compone según la cifra actual del plan, también la digitada, y recalcula el SOM por marca, mercado y mes. Si no se dice el nivel, lo pregunta. El total de la línea cambia también lo que el filtro no muestra, y la respuesta lo dice.
- **RN-169** 🟩 En ese reparto el Planner puede dejar sin tocar marcas o mercados: conservan su cifra y la diferencia va a los demás. Una marca se congela en todos sus mercados, salvo que se nombre uno.
- **RN-170** 🟩 Si solo cambia el mercado, la evacuación se mantiene y el SOM se recalcula; un SOM digitado antes en esos meses deja de estar fijo.
- **RN-171** 🟩 No se aplica nada, y se dice por qué, si lo cerrado y lo congelado superan el total, si no queda dónde repartir, si el SOM de TQ pasa de 100 % o si el mismo mensaje fija además una cifra de lo que compone el total. El total no queda amarrado: un cambio o un cargue posterior no vuelve a repartirlo.
- **RN-173** 🟩 El Planner puede decir con qué SOM o cobertura cierra diciembre una marca y pedir que los meses lleguen de a poco. El asistente parte del valor del último mes real, según el corte vigente, y cambia lo mismo en cada mes abierto del plan, hacia arriba o hacia abajo. Reemplaza lo digitado en esos meses. La respuesta dice de dónde parte, cuánto cambia por mes y, en el SOM, cómo queda el total del año — porque cerrar diciembre en una cifra no es tener esa cifra en el año.
- **RN-174** 🟩 En mercado y evacuación, diciembre llega a la cifra pedida y cada mes abierto recibe una parte creciente del ajuste, sobre su cifra actual en el plan — para conservar la estacionalidad.
- **RN-175** 🟩 El ajuste gradual no se aplica, y se dice por qué, si la marca no tiene último real, si el mercado o la evacuación no tiene cifra en diciembre, si no hay meses abiertos, si el SOM de TQ pasa de 100 %, si una meta previa lo contradice o si el mismo mensaje fija otra cifra en esos meses.

## Panel del asistente

**Qué ve:** el plan sobre el que trabaja, la conversación con el agente y la herramienta de cada respuesta, una tarjeta por cambio con «Revertir», la viabilidad y los gráficos; abajo, el micrófono para dictar, la lectura en voz alta y la caja de texto.
**Qué puede hacer:**
1. Abre el panel con «Escribir», en el botón del asistente junto a la campana (RN-98).
2. Escribe o dicta una pregunta o instrucción y la envía (RN-100), o conversa con «Hablar» sin abrir el panel (RN-105, RN-143).
3. Revierte un cambio (RN-58), o aprueba o rechaza el que quedó sin aplicar porque el plan cambió (RN-54).
4. Fija un gráfico en los dashboards de Planeación.
5. Empieza una conversación nueva, o reabre, renombra o elimina una desde «Chats» en el menú (RN-148, RN-150).
**Escribe:** las operaciones pedidas en el plan de la pantalla, como pendientes hasta Guardar (RN-99), y los chats del Planner (RN-148).
**Si falla:**
- No hay conexión con el proveedor de IA → se lee que el asistente no está disponible y el plan no cambia (RN-136).
- No hay un plan abierto → se lee «Abra Planeación desde SOMóvil o Planeación Tabular…» y no deja escribir; con «Hablar» sí se puede navegar (RN-142).
- El plan cambió desde la simulación → se vuelve a simular y se muestra el motivo; la propuesta sigue pendiente (RN-26).
- La propuesta es de otro plan que el de la pantalla → se lee que vuelva a ese filtro para aplicarla o revertirla y el plan no cambia (RN-101).
- El navegador no permite dictar → el micrófono y «Hablar» quedan deshabilitados y explican que use Chrome o Edge.
- Sin permiso de micrófono → la conversación termina y se lee el motivo (RN-105).
- No se pueden guardar los chats → el menú dice «No se están guardando: se pierden al recargar» y el asistente sigue funcionando (RN-151).
**Captura:** `asistente-panel`

**Insumo:** mercado «Antigripales» de Analgésicos, Colombia, Institucional.
- **CA-02-01** Desde SO Móvil pide «llenado de piscina de Marca C en marzo por 500» → el chat dice «Planificador → Registrar evento», queda aplicado sin aprobarlo y se lee «Guardar (1)».

- **CA-02-02** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 1.200 en marzo para Antigripales» → el chat dice «Planificador → Fijar celdas» y, sin pulsar nada más ni ver una tabla de impacto, marzo muestra 1.200 en amarillo y se lee «Guardar (1)».

- **CA-02-03** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 2.000 en abril» sin nombrar el mercado → abril muestra 2.000 al instante y se lee «Guardar (1)».

- **CA-02-04** Desde SO Móvil con «Antigripales» filtrado, pide «Pon el trimestre 2 en 9.000» → el trimestre 2 de la Nueva Proyección suma 9.000, abril a junio quedan en amarillo y se lee «Guardar (3)».
- **CA-02-05** Desde SO Móvil con «Antigripales» filtrado, pide «Que crezca el año 8 %» → el chat dice «+8,0 % frente a» la base, el total año cambia, los doce meses quedan en amarillo y se lee «Guardar (12)».

- **CA-02-06** Desde SO Móvil con «Antigripales» filtrado, pide «Pon el crecimiento del trimestre 3 en 2 %» → el chat dice «trimestre 3» y «+2,0 % frente a» la base, el trimestre 3 cambia, julio a septiembre quedan en amarillo y se lee «Guardar (3)».

- **CA-02-08** Desde SO Móvil con «Antigripales» filtrado, pide «El trimestre 2 crece 5 % y el trimestre 3 en 6.000» → el chat lista los dos trimestres, abril a septiembre quedan en amarillo y se lee «Guardar (6)».

- **CA-02-09** Desde SO Móvil con «Antigripales» filtrado, digita 99.999 en marzo, pide «Copia el forecast» y responde «Mercado» → el asistente pregunta primero la variable y, sin pulsar nada más, marzo vuelve a la cifra del forecast, los doce meses quedan en amarillo y se lee «Guardar (13)»: el digitado más los doce copiados (RN-92).
- **CA-02-10** Después de CA-02-09 pide «también el SOM» → sin preguntar, copia la participación y se lee «Guardar (25)»; «Revertir» la quita y se lee «Guardar (13)».

- **CA-02-11** Desde SO Móvil con «Antigripales» filtrado, pide «deja todos los meses del 2027 para el mercado en 40mil millones» → el chat dice «Planificador → Fijar celdas», cada mes de 2027 muestra 40.000 y se lee «Guardar (12)».

- **CA-02-07** Desde SO Móvil con «Antigripales» filtrado, pulsa «Hablar» y dice «Pon 1.200 en marzo para Antigripales» → lo dicho aparece en el chat, marzo muestra 1.200 en amarillo, se lee «Guardar (1)», la respuesta se lee en voz alta y, al no oír más, la conversación termina sola.

- **CA-02-12** Desde SO Móvil con «Antigripales» filtrado, pide «Pon la evacuación en 500 en marzo» y luego «y en abril 600» → se fija la evacuación de Marca C en los dos meses y se lee «Guardar (2)».
- **CA-02-13** Después de CA-02-12 pregunta «¿Cómo está el mercado?» → el chat dice «Analista → Consultar mercado» y sigue en «Guardar (2)».
- **CA-02-14** En Inicio pasa el cursor por el botón del asistente, pulsa «Hablar» y dice «Abre la gráfica de Ecuador» → sin abrir el panel, se abre la Gráfica con Ecuador; al decir «Filtra la marca F» quedan Marca F, su mercado y su línea.
- **CA-02-15** Después de CA-02-14 pulsa «Escribir» → el chat tiene lo hablado y dice «Orquestador → Navegar».
- **CA-02-16** Escribe «Abre la gráfica» en el panel → la pantalla no cambia y se lee que use «Hablar».
- **CA-02-17** Digita enero en SO Móvil sin guardar y dice «Ve a inicio» → aparece el aviso de cambios sin guardar; con «Seguir editando» sigue en SO Móvil con enero intacto.
- **CA-02-18** En la Gráfica dice «Muestra el forecast» → se enciende «Visualizar forecast» con sus filas en la tabla; con «Quita el forecast» se apaga.
- **CA-02-19** En la Gráfica dice «Muestra el inventario de Marca B» → se abre la Tabla con ese dashboard elegido, para Marca B y a la vista.
- **CA-02-20** En Inicio dice «Abre so móvil de Ecuador con protección solar y pon enero en 500» → se abre SO Móvil con esos filtros y enero queda en 500, pendiente de guardar.
- **CA-02-21** Con enero digitado sin guardar en SO Móvil dice «Filtra Ecuador con protección solar y pon marzo en 500» y elige «Seguir editando» → siguen el filtro, enero y marzo como estaban.
- **CA-02-22** Crea seis chats con «Nueva conversación» → «Chats» muestra los cinco más recientes y el primero ya no está.
- **CA-02-23** Después de CA-02-22 recarga la página → siguen los cinco y el panel muestra el que estaba abierto; al elegir otro se ve su conversación sin cambiar de pantalla.
- **CA-02-24** Elimina un chat y confirma → sale de la lista y no vuelve al recargar.
- **CA-02-25** En la Tabla, con todos los mercados de Analgésicos, pide «Evacuación de la línea en» un total mayor «sin tocar Marca A» → el total línea queda en esa cifra, Marca A no cambia, Marca B y Marca C suben en el mismo porcentaje, el mercado no cambia y el SOM de Marca B sí; «Revertir» lo deshace.
- **CA-02-26** En la Tabla pide «SOM de Marca A cerrando el año en 20 % y sube proporcionalmente» → diciembre queda en 20,0 %, los doce meses suben en pasos iguales y la respuesta dice el último real del que parte; «Revertir» lo deshace.

## Lo que no hace

- No consulta fuentes externas (RN-20).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-20 aplicada | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.3 | 2026-12-05 | Panel lateral global con voz y orquestador: RN-97 a RN-100, sección Panel del asistente y CA-02-01 | Pedido del Planner | — | Líder del proyecto |
| 0.4 | 2026-12-05 | Aprobar o revertir solo sobre el plan de la pantalla (RN-101) | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-17 | Fijar cifras de SO Móvil por chat con un LLM: RN-102 y CA-02-02 | Pedido del Planner | — | Líder del proyecto |
| 0.6 | 2026-12-17 | RN-102 trabaja solo sobre los filtros que se ven (mercado filtrado incluido) y muestra la aclaración del modelo; CA-02-03 | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-17 | RN-103: las cifras de un mercado se aplican al instante, sin tabla; CA-02-02 y CA-02-03 sin «Aprobar» | Pedido del Planner | — | Líder del proyecto |
| 0.8 | 2026-12-17 | RN-104: totales de trimestre y año, y crecimiento del año, repartidos entre los meses; CA-02-04 y CA-02-05 | Pedido del Planner | — | Líder del proyecto |
| 0.9 | 2026-12-17 | RN-104 incluye el crecimiento de un trimestre; CA-02-06 | Pedido del Planner | — | Líder del proyecto |
| 0.10 | 2026-12-17 | RN-105: conversación por voz manos libres; CA-02-07 | Pedido del Planner | — | Líder del proyecto |
| 0.11 | 2026-12-17 | RN-106: charla breve con frases cordiales; la ayuda se etiqueta «Ayuda» | Pedido del Planner | — | Líder del proyecto |
| 0.12 | 2026-12-21 | RN-104 admite varios períodos en un mensaje; CA-02-08 | Pedido del Planner | — | Líder del proyecto |
| 0.13 | 2026-12-28 | El mensaje sin plan abierto usa los nombres nuevos: «Planeación desde SOMóvil» y «Planeación Tabular» | Pedido del Planner | — | Líder del proyecto |
| 0.14 | 2026-12-28 | RN-133: copiar el forecast al plan, con pregunta por la variable; CA-02-09 | Pedido del Planner | — | Líder del proyecto |
| 0.15 | 2026-12-28 | RN-133 mantiene el tema después de copiar; RN-134: SOM es participación; CA-02-10 | Pedido del Planner | — | Líder del proyecto |
| 0.16 | 2026-12-28 | RN-133: la copia del forecast se aplica al instante, sin aprobación; CA-02-09 y CA-02-10 ajustados | Pedido del Planner | — | Líder del proyecto |
| 0.17 | 2026-12-28 | RN-135: las órdenes que nombran el mercado fijan cifras, en la unidad de la pantalla; CA-02-11 | Reporte del Planner | — | Líder del proyecto |
| 0.18 | 2026-12-28 | El Orquestador y los agentes son de IA (RN-97, RN-136, RN-137); todo cambio se aplica al instante (RN-32, RN-53, RN-54, RN-57, RN-103); las cuatro variables por chat (RN-102); CA-02-12 y CA-02-13 | Pedido del Planner | — | Líder del proyecto |
| 0.19 | 2026-12-28 | Botón con «Hablar» y «Escribir», y navegación por voz: RN-139 a RN-143 y CA-02-14 a CA-02-17; RN-98, RN-99, RN-102, RN-105 y CA-02-07 ajustados | Pedido del Planner | — | Líder del proyecto |
| 0.20 | 2026-12-29 | La voz maneja los controles de la vista: RN-144, CA-02-18 y CA-02-19 | Pedido del Planner | — | Líder del proyecto |
| 0.21 | 2026-12-29 | RN-145: «pronóstico» y «sugerido de TI» son el forecast | Pedido del Planner | — | Líder del proyecto |
| 0.22 | 2026-12-29 | Una orden por voz navega y además cambia el plan o pregunta: RN-146, CA-02-20 y CA-02-21; RN-141 ajustada | Pedido del Planner | — | Líder del proyecto |
| 0.23 | 2026-12-29 | RN-147: la respuesta a una pregunta vuelve al agente que la hizo | Pedido del Planner | — | Líder del proyecto |
| 0.24 | 2026-12-29 | Chats guardados por Planner, hasta cinco, y «Nueva conversación»: RN-148 a RN-151 y CA-02-22 a CA-02-24 | Pedido del Planner | — | Líder del proyecto |
| 0.25 | 2026-12-30 | RN-139 admite que evaluar la viabilidad abra su pantalla por escrito; RN-57 remite a PAN-12 | Pedido del Planner | — | Líder del proyecto |
| 0.26 | 2026-12-31 | RN-167: pregunta el mercado de una marca que está en varios | Decisión del negocio (ADR 0010) | — | Líder del proyecto |
| 0.27 | 2026-12-31 | Repartir un total de línea, mercado o marca, con partes sin tocar: RN-168 a RN-171 y CA-02-25 | Pedido del Planner | — | Líder del proyecto |
| 0.28 | 2026-12-31 | Llegar de a poco a la cifra con la que cierra el año: RN-173 a RN-175 y CA-02-26 | Pedido del Planner | — | Líder del proyecto |
