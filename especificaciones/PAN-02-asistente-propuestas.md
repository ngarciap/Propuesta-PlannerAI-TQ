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
**Fuera de alcance:** que el asistente guarde en la base sin «Guardar» (RN-32) o aplique sin aprobación algo distinto de las cifras de un mercado (RN-103).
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
- **RN-100** 🟨 Supuesto: la voz usa el reconocimiento y la síntesis del navegador (Chrome o Edge); lo dictado queda escrito para que el Planner lo revise y lo envíe (RN-34), y las respuestas se leen en voz alta si activa la lectura — porque RN-41 no ha aprobado un servicio de voz corporativo. El audio lo procesa el proveedor del navegador (Google o Microsoft), fuera de TQ: con datos reales necesita el visto bueno de seguridad.

## Panel del asistente

**Qué ve:** el plan sobre el que trabaja, la conversación con el agente que respondió cada mensaje, las propuestas con su antes y después, la viabilidad y los gráficos; abajo, el micrófono, la lectura en voz alta y la caja de texto.
**Qué puede hacer:**
1. Abre el panel con el botón del asistente junto a la campana (RN-98).
2. Escribe o dicta una pregunta o instrucción y la envía (RN-100).
3. Aprueba, rechaza o revierte una propuesta (RN-32, RN-54, RN-58).
4. Fija un gráfico en los dashboards de Planeación.
**Escribe:** las operaciones aprobadas en el plan de la pantalla, como pendientes hasta Guardar (RN-99).
**Si falla:**
- No hay un plan abierto → se lee «Abra Planeación o SO Móvil…» y no deja escribir.
- El plan cambió desde la simulación → se vuelve a simular y se muestra el motivo; la propuesta sigue pendiente (RN-26).
- La propuesta es de otro plan que el de la pantalla → se lee que vuelva a ese filtro para aplicarla o revertirla y el plan no cambia (RN-101).
- El navegador no permite dictar → el micrófono queda deshabilitado y explica que use Chrome o Edge.
**Captura:** `asistente-panel`

**Insumo:** mercado «Antigripales» de Analgésicos, Colombia, Institucional.
- **CA-02-01** Desde SO Móvil pide «llenado de piscina de Marca C en marzo por 500» y aprueba → el chat dice «Agente: Eventos», la propuesta queda aplicada y se lee «Guardar (1)».

- **CA-02-02** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 1.200 en marzo para Antigripales» → el chat dice «Agente: Cifras» y, sin pulsar nada más ni ver una tabla de impacto, marzo muestra 1.200 en amarillo y se lee «Guardar (1)».

- **CA-02-03** Desde SO Móvil con «Antigripales» filtrado, pide «Pon 2.000 en abril» sin nombrar el mercado → abril muestra 2.000 al instante y se lee «Guardar (1)».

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
