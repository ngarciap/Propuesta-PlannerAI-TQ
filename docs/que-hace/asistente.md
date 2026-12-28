# Asistente (panel lateral, en todas las pantallas)

Especificación: PAN-02 (RN-50 a RN-58, RN-97 a RN-102, RN-106, CA-02-01 a CA-02-07, RN-103, RN-104, RN-105, RN-133 a RN-135, CA-02-09 a CA-02-11) en `especificaciones/`. Decisión de arquitectura:
[ADR 0003](../adr/0003-orquestador-y-voz-del-asistente.md) y [ADR 0005](../adr/0005-llm-para-cifras-del-asistente.md).

## Qué hace hoy

- El botón del asistente (un recuadro con «AI» y un destello, `components/Common/IconoAsistente.tsx`), junto a la campana, abre y cierra un panel a la derecha que empuja el contenido (en móvil ocupa la pantalla).
  Solo lo tiene el rol Planner. La aplicación recuerda en el navegador si quedó abierto (`localStorage`, clave `asistente-abierto`).
- Arriba del chat se lee el plan sobre el que trabaja: el contexto de Planeación, el del mercado filtrado en SO Móvil (año siguiente) o,
  en otras pantallas, el último usado. Sin ninguno, explica que abra Planeación desde SOMóvil o Planeación Tabular y no deja escribir.
- Con una llave configurada, una instrucción que ninguna regla reconoce («pon 1.200 en marzo para Dolor y fiebre») la interpreta un modelo
  de lenguaje (agente «Cifras»): devuelve mercado y cifras por mes, y se aplican al instante al plan de la pantalla como pendientes (RN-103), sin pedir aprobación.
  Además de un mes, acepta el total de un trimestre, el total del año, o el crecimiento de cualquiera de los dos (RN-104): el servidor reparte la cifra
  entre los meses abiertos del período en proporción a lo que se ve (incluidos los meses ya digitados, para que el total quede exacto) y
  entrega el resultado como cifras fijadas de cada mes (amarillo y contador de SO Móvil). El crecimiento se mide como el % ∆ del período
  frente al mismo período de la Nueva Proyección del año en curso según el escenario en pantalla y los estimados digitados (el panel los envía como `escenario` y `planes`); en Planeación no se
  puede pedir. La línea del chat dice el resultado, por ejemplo «total año 40.000 (+8,0 % frente a 37.037), repartido proporcionalmente».
  Trabaja solo sobre lo que se ve: el país, la línea, el tipo de venta y el año del plan y, en SO Móvil, el mercado filtrado, que no hace
  falta nombrar y es el único permitido. El modelo no escribe texto para el Planner: elige entre fijar cifras o «no aplica» con un motivo
  cerrado, y las frases las pone el servidor. Si el mensaje nombra otro país, línea, tipo de venta, año o mercado, lo dice y no propone
  nada; si falta el mercado y hay varios, lo pregunta con sus opciones (nunca lo adivina); si falta el mes o la cifra, da un ejemplo; si no
  es de cifras, responde la ayuda y la etiqueta como «Agente: Ayuda». Un saludo, un «¿cómo estás?», un «gracias» o una despedida sin
  petición (RN-106) reciben una frase cordial fija que recuerda en qué ayuda; si el mensaje mezcla cortesía y petición, se evalúa la petición. El chat muestra una línea («Dolor y fiebre: enero 35.000. Queda pendiente hasta «Guardar».») y la tarjeta compacta de la propuesta, sin tabla
  de impacto y con «Revertir». Si la simulación no es válida (un mes cerrado, por ejemplo) no se aplica y se lee el motivo. Si el plan cambió
  mientras el modelo respondía, o ya no es el que se ve, queda como propuesta pendiente de «Aprobar». Si el proveedor falla o no devuelve una instrucción utilizable, responde la ayuda y lo registra; sin
  llave, nunca se llama al modelo.
- Chat con guiones fijos: mercado y competencia, explicación del forecast, viabilidad de una participación, fijar una participación,
  sugerir la cobertura histórica, marcas foco y llenado de piscina. Cada respuesta dice qué agente la dio. Toda escritura llega como
  propuesta simulada con el antes y el después; el Planner la aprueba, la rechaza o, una vez aplicada, la revierte. Si el plan cambió
  desde la simulación, se vuelve a simular antes de aprobar. Lo aprobado entra al plan como pendiente, en amarillo, hasta «Guardar»
  ([Guardar y deshacer](guardar-planes.md)), y la pantalla abierta se recalcula. Solo se aprueba o revierte una propuesta del plan que
  se ve.
- «Copia el forecast» (RN-133, agente «Copiar forecast») pregunta qué variable: mercado, participación, evacuación, cobertura o todas; si el
  mensaje ya la nombra, no pregunta. Fija al instante, sin aprobación y con «Revertir» como las cifras (RN-103), los meses abiertos del plan que se ve con el forecast vigente, en el mercado filtrado y sus
  marcas TQ o en toda la línea, y reemplaza lo digitado. «Todas» fija mercado, evacuación y cobertura, y la participación se calcula de ellas.
  Si el plan ya tenía esas cifras, lo dice: solo quedan fijadas. Si un total de año o trimestre fijado lo impide, no se aplica y se lee
  el motivo. No limita la copia a un mes o una marca aunque el mensaje los nombre: el chat dice qué abarcó.
  El tema sigue abierto después de copiar: «también el SOM» copia esa variable sin volver a preguntar.
- Con llave, una orden («pon», «deja», «fija», «crezca»…) que nombra el mercado o el forecast va al agente «Cifras»; una pregunta va a la
  consulta (RN-135). El modelo recibe la unidad de la pantalla (millones de pesos en Colombia, miles de dólares en los demás) y convierte la
  magnitud dicha: «40 mil millones» entra como 40.000. «Todos los meses en X» pone X en cada mes abierto.
- «SOM» vale como participación para todos los agentes que se eligen por reglas (RN-134).
- La conversación, las propuestas y los gráficos fijados se conservan al cambiar de pantalla; se pierden al recargar la página.
- Voz: el micrófono dicta en español (es-CO) en la caja de texto y el Planner revisa y envía; con «leer en voz alta» activo, las
  respuestas se leen. Usa la Web Speech API del navegador: solo Chrome y Edge, y el audio lo procesa el proveedor del navegador. En otros
  navegadores el micrófono queda deshabilitado.
- Conversación por voz (RN-105): el botón «Conversar» escucha, muestra lo dicho en la caja de texto y, al callar, lo envía solo por el mismo
  camino del chat escrito (las cifras de SO Móvil y la copia del forecast entran como pendientes; el resto, como propuesta). Lee la respuesta en voz alta (voz es-CO
  o la primera en español del equipo) y vuelve a escuchar; mientras lee aparece «Interrumpir». Termina con el mismo botón, al cerrar el
  panel, tras dos escuchas seguidas sin voz, sin permiso de micrófono o si el mensaje falla. No pide revisar antes de enviar. Con la
  conversación activa el micrófono de dictado queda deshabilitado.

## Cómo funciona

- `POST /api/Asistente/mensaje` recibe el contexto, las operaciones del plan y el mensaje. `modules/asistente/service.py` arma el turno
  (datos, plan calculado, texto normalizado y marca mencionada), el enrutador elige un agente y el agente responde; la respuesta lleva
  `agente`. El enrutador es `EnrutadorPorReglas` (palabras clave, en un orden fijo); un nombre de agente desconocido responde la ayuda y
  queda en el log. Ningún agente escribe: solo devuelve propuestas simuladas.
- En el navegador, `AsistenteProvider` (alrededor del layout, dentro de `PlanesProvider`) guarda el contexto activo, los mensajes, las
  propuestas y los gráficos fijados. Las pantallas publican su contexto con `usePublicarContexto`. Aprobar o revertir cambia el plan
  compartido; Planeación y SO Móvil lo detectan y se recalculan.
- El panel envía además el mercado filtrado de SO Móvil (`mercado` en la solicitud); en Planeación y al volver a «(Todos)» no se envía.
- Al proveedor del modelo salen solo el mensaje, los filtros que se ven, los nombres de los mercados y los meses abiertos; el mercado se restringe a los del
  contexto y la respuesta se valida con el mismo esquema de `FijarCeldas`. Se configura con `BE_LLM_API_KEY`, `BE_LLM_MODELO`,
  `BE_LLM_BASE_URL` (https salvo en la máquina local) y `BE_LLM_TIMEOUT` (`.env.example`). Hoy usa una cuenta propia, solo con datos sintéticos.
- Las respuestas de «Copiar forecast» llevan `tema` y el panel lo devuelve con el mensaje siguiente. Lo continúa un mensaje que solo trae
  variables o «todas» («también el SOM»); cualquier otro pasa por el enrutador. La ayuda y la cortesía conservan el tema; otro agente lo
  cierra. El servidor no guarda la conversación.
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`.

## Dudas

- RN-41 sigue abierta: qué modelo de lenguaje y qué servicio de voz corporativo se usarán (la cuenta propia es temporal).
- Con la llave puesta, un mensaje cualquiera que ninguna regla reconoce se envía al proveedor, incluso uno que no es de cifras.
- En SO Móvil con «(Todos)» el panel conserva el último plan que se vio (RN-99) y el asistente pregunta el mercado.
- Las demás respuestas con propuesta (participación, cobertura, marcas foco, eventos) siguen esperando la aprobación del Planner.
- En la conversación por voz un error de transcripción se aplica sin revisión previa: queda pendiente hasta «Guardar» y se revierte con «Revertir».
- Solo «Copiar forecast» recuerda el tema: los demás agentes tratan cada mensaje por separado («también Marca B» no continúa el anterior).
- Las cifras de un reparto o de una copia del forecast quedan congeladas como números por mes: si después cambia el forecast, esos meses no se mueven.
- Un mismo mensaje puede traer varios períodos (p. ej. «el trimestre 2 crece 5 % y el 3, 3 %», o uno en % y otro en valor, o un trimestre y un mes suelto): se aplican juntos en una sola propuesta y la línea del chat los lista separados por «;». Si dos períodos repiten meses (un trimestre y el año, o un trimestre y uno de sus meses) no se aplica ninguno y se pide repetir sin solapamiento; si uno falla, tampoco se aplica ninguno. Solo se admite un mercado por mensaje.
