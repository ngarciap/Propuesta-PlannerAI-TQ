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

**Objetivo:** que el Planner pregunte, pida análisis y dé instrucciones de modelo por chat o voz, y apruebe, ajuste o rechace las propuestas de cifras que arma el asistente, sin ingresar dato a dato.
**Fuera de alcance:** que el asistente guarde en la base sin «Guardar» (RN-32) o aplique sin aprobación algo distinto de las cifras de un mercado (RN-103) o la copia del forecast (RN-133).
**Quién lo usa:** el Planner, desde cualquier pantalla, en el panel lateral del asistente.

- **RN-50** 🟩 La conversación es en español, por chat y por voz, con la transcripción visible.
- **RN-51** 🟩 El asistente responde preguntas sobre las variables con conclusiones escritas y, si aplica, un dashboard (PAN-03).
- **RN-52** 🟩 El asistente sugiere participación, cobertura o método de distribución con su razonamiento y los datos que lo soportan.
- **RN-53** 🟩 Instrucciones de modelo («fija estas 3 marcas y reparte el resto por peso histórico») se traducen a operaciones del motor y llegan como propuesta.
- **RN-54** 🟩 Cada propuesta muestra el antes y el después por variable y nivel; el Planner la aprueba completa o en parte (por marca, mes o variable), la ajusta y vuelve a simular, o la rechaza con motivo opcional.
- **RN-55** 🟩 Varias propuestas pendientes sobre las mismas celdas se muestran como conflicto y el Planner elige cuál prevalece.
- **RN-56** 🟩 El asistente explica el forecast en lenguaje no técnico y señala qué supuesto tendría que cambiar para llegar a la cifra del Planner.
- **RN-57** 🟩 Al proponer una participación, el asistente muestra la viabilidad (IND-13) y alerta si luce poco alcanzable.
- **RN-58** 🟩 Una propuesta aplicada se puede revertir y restaura los valores anteriores.
- **RN-97** 🟩 Un orquestador pasa cada mensaje al agente que corresponde (mercado y competencia, forecast, viabilidad, participación, cobertura, marcas foco o eventos) y el chat muestra qué agente respondió.
- **RN-98** 🟩 El asistente vive en un panel lateral derecho que el Planner abre y cierra con el botón junto a la campana, en cualquier pantalla; la conversación, las propuestas y los gráficos fijados se conservan al cambiar de pantalla y la aplicación recuerda si el panel quedó abierto.
- **RN-99** 🟩 El asistente trabaja sobre el plan de la pantalla: en Planeación el contexto elegido, en SO Móvil el del mercado filtrado (año siguiente) y en las demás el último usado, siempre visible arriba del chat. Lo aprobado entra al plan como pendiente hasta Guardar (RN-92).
- **RN-102** 🟩 Una instrucción en lenguaje libre para fijar la cifra de un mercado en uno o más meses («pon 1.200 en marzo para Dolor y fiebre») la interpreta un modelo de lenguaje y llega como propuesta, igual que las demás (RN-32); solo si ninguna otra regla del orquestador aplica, y solo con datos sintéticos — porque RN-41 sigue abierta. Trabaja únicamente sobre lo que el Planner ve: el país, la línea, el tipo de venta, el año y, en SO Móvil, el mercado filtrado (que no necesita nombrar); si pide otro filtro, el asistente lo dice y no propone nada; si falta el mercado, lo pregunta.
- **RN-103** 🟩 Las cifras de un mercado que el Planner pide al asistente (RN-102) entran al plan al instante como pendientes, en amarillo y sin tabla de impacto (RN-92); el chat dice en una línea qué quedó y ofrece «Revertir». Si la simulación no es válida (p. ej. un mes cerrado) no se aplican y se lee el motivo. «Guardar» sigue siendo la aprobación final — porque el Planner ya ve la cifra en pantalla antes de guardarla y «Deshacer» la descarta.
- **RN-104** 🟩 En SO Móvil, además de un mes, el Planner puede pedir al asistente el total de un trimestre o del año, o su crecimiento («crezca el año 8 %», «pon el crecimiento del trimestre 3 en 2 %»). El asistente reparte la cifra entre los meses abiertos del período en proporción a lo que se ve, incluidos los meses ya digitados, de modo que el total quede exacto, y lo aplica como cifras fijadas (RN-103). El crecimiento es el % ∆ del período (IND-15) frente al mismo período de la Nueva Proyección del año en curso que se ve: el escenario en pantalla con los estimados digitados (RN-87, RN-130); fuera de SO Móvil no se puede pedir — porque el escenario solo existe ahí. No admite un total menor que lo ya cerrado. Un mismo mensaje puede pedir varios períodos, cada uno con su % o su valor, y se aplican juntos; si se solapan o uno falla, no se aplica ninguno.
- **RN-133** 🟩 El Planner puede pedir «copia el forecast»: si no nombra la variable, el asistente pregunta si copia mercado, participación, evacuación, cobertura o todas. Copia el forecast vigente a los meses abiertos del plan de la pantalla —el mercado filtrado con sus marcas TQ o, sin filtro, toda la línea— como cifras fijadas que reemplazan lo digitado. Se aplica al instante como pendiente, sin aprobación ni tabla de impacto y con «Revertir», igual que RN-103 — porque el Planner la revisa en pantalla antes de «Guardar». «Todas» fija mercado, evacuación y cobertura; la participación se calcula de ellas, porque participación y evacuación no se fijan a la vez. La cobertura del forecast es su colocación ÷ su evacuación. Si un total de año o trimestre ya fijado lo impide, no se copia y se lee el motivo. El tema sigue abierto después de copiar: «también el SOM» copia esa variable, hasta que el Planner pida otra cosa; un agradecimiento no lo cierra.
- **RN-134** 🟩 «SOM» es la participación en cualquier instrucción al asistente — porque así la llama el Planner.
- **RN-135** 🟩 Una orden («pon», «deja», «fija», «crezca»…) que nombra el mercado o el forecast fija cifras (RN-102) y no responde la consulta de ese tema; una pregunta sí. Las cifras se entienden en la unidad de la pantalla —millones de pesos en Colombia, miles de dólares en los demás países— y una magnitud dicha se convierte: «40 mil millones» de pesos es 40.000. «Todos los meses en X» es X en cada mes abierto, no el total del año.
- **RN-100** 🟨 Supuesto: la voz usa el reconocimiento y la síntesis del navegador (Chrome o Edge); lo dictado queda escrito para que el Planner lo revise y lo envíe (RN-34), y las respuestas se leen en voz alta si activa la lectura — porque RN-41 no ha aprobado un servicio de voz corporativo. El audio lo procesa el proveedor del navegador (Google o Microsoft), fuera de TQ: con datos reales necesita el visto bueno de seguridad.
- **RN-105** 🟨 El Planner puede conversar por voz: con «Conversar» el navegador escucha, la transcripción se ve en la caja mientras habla, al callar se envía sola como cualquier mensaje (mismas reglas que el chat escrito: RN-103 para cifras, RN-133 para copiar el forecast y aprobación para el resto), la respuesta se lee en voz alta y vuelve a escuchar. «Interrumpir» corta la lectura y «Conversar» otra vez termina; también termina tras dos escuchas seguidas sin voz, sin permiso de micrófono o si el mensaje falla. En este modo no hay revisión previa al envío (RN-34): lo aplicado queda pendiente hasta «Guardar» y se puede revertir — porque el Planner pidió manos libres. Mismo supuesto de RN-100: voz del navegador, solo con datos sintéticos.
- **RN-106** 🟨 Un saludo, un «¿cómo estás?», un agradecimiento o una despedida —sin ninguna petición— reciben una frase cordial y breve que recuerda en qué puede ayudar el asistente, etiquetada «Agente: Ayuda». Si el mensaje mezcla cortesía con una petición, se evalúa la petición: cifras del plan, o la ayuda si no trata de la Nueva Proyección. El modelo solo clasifica el mensaje; las frases las escribe el servidor — porque con texto libre del modelo el asistente se salía de tema y de idioma (ADR 0005).

## Panel del asistente

**Qué ve:** el plan sobre el que trabaja, la conversación con el agente que respondió cada mensaje, las propuestas con su antes y después, la viabilidad y los gráficos; abajo, el micrófono, «Conversar», la lectura en voz alta y la caja de texto.
**Qué puede hacer:**
1. Abre el panel con el botón del asistente junto a la campana (RN-98).
2. Escribe o dicta una pregunta o instrucción y la envía (RN-100), o conversa por voz sin teclado (RN-105).
3. Aprueba, rechaza o revierte una propuesta (RN-32, RN-54, RN-58).
4. Fija un gráfico en los dashboards de Planeación.
**Escribe:** las operaciones aprobadas en el plan de la pantalla, como pendientes hasta Guardar (RN-99).
**Si falla:**
- No hay un plan abierto → se lee «Abra Planeación desde SOMóvil o Planeación Tabular…» y no deja escribir.
- El plan cambió desde la simulación → se vuelve a simular y se muestra el motivo; la propuesta sigue pendiente (RN-26).
- La propuesta es de otro plan que el de la pantalla → se lee que vuelva a ese filtro para aplicarla o revertirla y el plan no cambia (RN-101).
- El navegador no permite dictar → el micrófono y «Conversar» quedan deshabilitados y explican que use Chrome o Edge.
- Sin permiso de micrófono → la conversación termina y se lee el motivo (RN-105).
**Captura:** `asistente-panel`

**Insumo:** mercado «Antigripales» de Analgésicos, Colombia, Institucional.
- **CA-02-01** Desde SO Móvil pide «llenado de piscina de Marca C en marzo por 500» y aprueba → el chat dice «Agente: Eventos», la propuesta queda aplicada y se lee «Guardar (1)».

- **CA-02-02** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 1.200 en marzo para Antigripales» → el chat dice «Agente: Cifras» y, sin pulsar nada más ni ver una tabla de impacto, marzo muestra 1.200 en amarillo y se lee «Guardar (1)».

- **CA-02-03** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 2.000 en abril» sin nombrar el mercado → abril muestra 2.000 al instante y se lee «Guardar (1)».

- **CA-02-04** Desde SO Móvil con «Antigripales» filtrado, pide «Pon el trimestre 2 en 9.000» → el trimestre 2 de la Nueva Proyección suma 9.000, abril a junio quedan en amarillo y se lee «Guardar (3)».
- **CA-02-05** Desde SO Móvil con «Antigripales» filtrado, pide «Que crezca el año 8 %» → el chat dice «+8,0 % frente a» la base, el total año cambia, los doce meses quedan en amarillo y se lee «Guardar (12)».

- **CA-02-06** Desde SO Móvil con «Antigripales» filtrado, pide «Pon el crecimiento del trimestre 3 en 2 %» → el chat dice «trimestre 3» y «+2,0 % frente a» la base, el trimestre 3 cambia, julio a septiembre quedan en amarillo y se lee «Guardar (3)».

- **CA-02-08** Desde SO Móvil con «Antigripales» filtrado, pide «El trimestre 2 crece 5 % y el trimestre 3 en 6.000» → el chat lista los dos trimestres, abril a septiembre quedan en amarillo y se lee «Guardar (6)».

- **CA-02-09** Desde SO Móvil con «Antigripales» filtrado, digita 99.999 en marzo, pide «Copia el forecast» y responde «Mercado» → el asistente pregunta primero la variable y, sin pulsar nada más, marzo vuelve a la cifra del forecast, los doce meses quedan en amarillo y se lee «Guardar (13)»: el digitado más los doce copiados (RN-92).
- **CA-02-10** Después de CA-02-09 pide «también el SOM» → sin preguntar, copia la participación y se lee «Guardar (25)»; «Revertir» la quita y se lee «Guardar (13)».

- **CA-02-11** Desde SO Móvil con «Antigripales» filtrado, pide «deja todos los meses del 2027 para el mercado en 40mil millones» → el chat dice «Agente: Cifras», cada mes de 2027 muestra 40.000 y se lee «Guardar (12)».

- **CA-02-07** Desde SO Móvil con «Antigripales» filtrado, pulsa «Conversar» y dice «Pon 1.200 en marzo para Antigripales» → lo dicho aparece en el chat, marzo muestra 1.200 en amarillo, se lee «Guardar (1)», la respuesta se lee en voz alta y, al no oír más, la conversación termina sola.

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
