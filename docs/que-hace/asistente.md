# Asistente (panel lateral, en todas las pantallas)

Especificación: PAN-02 (RN-50 a RN-58, RN-97 a RN-102, CA-02-01 a CA-02-03, RN-103) en `especificaciones/`. Decisión de arquitectura:
[ADR 0003](../adr/0003-orquestador-y-voz-del-asistente.md) y [ADR 0005](../adr/0005-llm-para-cifras-del-asistente.md).

## Qué hace hoy

- El botón del asistente (un recuadro con «AI» y un destello, `components/Common/IconoAsistente.tsx`), junto a la campana, abre y cierra un panel a la derecha que empuja el contenido (en móvil ocupa la pantalla).
  Solo lo tiene el rol Planner. La aplicación recuerda en el navegador si quedó abierto (`localStorage`, clave `asistente-abierto`).
- Arriba del chat se lee el plan sobre el que trabaja: el contexto de Planeación, el del mercado filtrado en SO Móvil (año siguiente) o,
  en otras pantallas, el último usado. Sin ninguno, explica que abra Planeación o SO Móvil y no deja escribir.
- Con una llave configurada, una instrucción que ninguna regla reconoce («pon 1.200 en marzo para Dolor y fiebre») la interpreta un modelo
  de lenguaje (agente «Cifras»): devuelve mercado y cifras por mes, y se aplican al instante al plan de la pantalla como pendientes (RN-103), sin pedir aprobación.
  Trabaja solo sobre lo que se ve: el país, la línea, el tipo de venta y el año del plan y, en SO Móvil, el mercado filtrado, que no hace
  falta nombrar y es el único permitido. El modelo no escribe texto para el Planner: elige entre fijar cifras o «no aplica» con un motivo
  cerrado, y las frases las pone el servidor. Si el mensaje nombra otro país, línea, tipo de venta, año o mercado, lo dice y no propone
  nada; si falta el mercado y hay varios, lo pregunta con sus opciones (nunca lo adivina); si falta el mes o la cifra, da un ejemplo; si no
  es de cifras, responde la ayuda. El chat muestra una línea («Dolor y fiebre: enero 35.000. Queda pendiente hasta «Guardar».») y la tarjeta compacta de la propuesta, sin tabla
  de impacto y con «Revertir». Si la simulación no es válida (un mes cerrado, por ejemplo) no se aplica y se lee el motivo. Si el plan cambió
  mientras el modelo respondía, o ya no es el que se ve, queda como propuesta pendiente de «Aprobar». Si el proveedor falla o no devuelve una instrucción utilizable, responde la ayuda y lo registra; sin
  llave, nunca se llama al modelo.
- Chat con guiones fijos: mercado y competencia, explicación del forecast, viabilidad de una participación, fijar una participación,
  sugerir la cobertura histórica, marcas foco y llenado de piscina. Cada respuesta dice qué agente la dio. Toda escritura llega como
  propuesta simulada con el antes y el después; el Planner la aprueba, la rechaza o, una vez aplicada, la revierte. Si el plan cambió
  desde la simulación, se vuelve a simular antes de aprobar. Lo aprobado entra al plan como pendiente, en amarillo, hasta «Guardar»
  ([Guardar y deshacer](guardar-planes.md)), y la pantalla abierta se recalcula. Solo se aprueba o revierte una propuesta del plan que
  se ve.
- La conversación, las propuestas y los gráficos fijados se conservan al cambiar de pantalla; se pierden al recargar la página.
- Voz: el micrófono dicta en español (es-CO) en la caja de texto y el Planner revisa y envía; con «leer en voz alta» activo, las
  respuestas se leen. Usa la Web Speech API del navegador: solo Chrome y Edge, y el audio lo procesa el proveedor del navegador. En otros
  navegadores el micrófono queda deshabilitado.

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
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`.

## Dudas

- RN-41 sigue abierta: qué modelo de lenguaje y qué servicio de voz corporativo se usarán (la cuenta propia es temporal).
- Con la llave puesta, un mensaje cualquiera que ninguna regla reconoce se envía al proveedor, incluso uno que no es de cifras.
- En SO Móvil con «(Todos)» el panel conserva el último plan que se vio (RN-99) y el asistente pregunta el mercado.
- Las demás respuestas con propuesta (participación, cobertura, marcas foco, eventos) siguen esperando la aprobación del Planner.
