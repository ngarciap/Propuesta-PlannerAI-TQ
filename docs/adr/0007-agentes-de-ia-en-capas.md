# ADR 0007 · Agentes de IA en capas para el asistente

- **Estado:** aceptada
- **Fecha:** 2026-12-28
- **Aprobó:** Líder del proyecto
- **Relación:** reemplaza el enrutador por reglas del [ADR 0003](0003-orquestador-y-voz-del-asistente.md) y el alcance del modelo del [ADR 0005](0005-llm-para-cifras-del-asistente.md).

## Contexto

El enrutador por palabras clave confundía órdenes con preguntas («deja todos los meses para el mercado en 40 mil millones» respondía la
consulta del mercado) y no entendía mensajes que continúan la conversación. El PRD §10 pide un orquestador que delega en agentes, y agentes
que llaman herramientas tipadas.

## Opciones consideradas

1. **Orquestador y dos especialistas, Analista y Planificador.** Separa los permisos: el Analista no tiene herramientas que cambien el plan.
   Contra: dos o tres llamadas al modelo por mensaje.
2. **Un solo agente con todas las herramientas.** Una llamada, más rápido. Contra: una pregunta puede terminar en un cambio, y no separa
   permisos como pide el PRD.
3. **Modelo con las reglas como respaldo.** Funciona sin proveedor. Contra: dos implementaciones del mismo comportamiento; el Planner la descartó.

## Decisión

Opción 1, con un bucle propio sobre la API de mensajes y el SDK que ya se usaba; sin dependencias nuevas.

- **Capa 1, Orquestador:** delega en uno o en los dos agentes, o responde cortesía con un motivo cerrado. No reescribe la petición.
- **Capa 2, Analista y Planificador:** eligen herramientas propias y sus parámetros. Un error de contrato se les devuelve una sola vez.
- **Capa 3, herramientas y motor:** validan contra la pantalla, calculan y simulan. El servidor escribe todas las frases.

Todo cambio válido entra al plan como pendiente, sin «Aprobar»: decide «Guardar». Se aparta del PRD §10, que pide aprobar cada propuesta,
por decisión del Planner.

## Lo que mostró la prueba con el modelo real

- Cuando el Orquestador reescribía la petición, cambiaba su sentido: «el trimestre en 120 mil millones» pasó a ser esa cifra cada mes. Por
  eso solo marca si el mensaje continúa la conversación y, en un mensaje mixto, copia la parte de cada agente; el servidor descarta la parte
  que no sea literal y agrega el turno anterior.
- Con toda la conversación, el especialista repetía cambios ya hechos. Recibe solo el último turno con acciones.
- El modelo completa el mercado o la marca con uno de la pantalla. El servidor solo acepta los que el Planner escribió; si no, pregunta.

## Consecuencias

- Al proveedor salen el mensaje, los filtros, los mercados y marcas TQ que se ven, los meses abiertos y los últimos seis mensajes con la
  herramienta y los parámetros usados. No salen cifras calculadas del plan.
- Sin proveedor no hay asistente (RN-136).
- Medido el 2026-12-28 con `claude-haiku-5-5` y datos sintéticos: mediana de 1,5 s por mensaje y máximo de 3,1 s.
- El modelo no es determinista: las pruebas automáticas usan un proveedor falso y no detectan un cambio de comportamiento del modelo real.
- RN-40: la auditoría previa al PR a `pruebas` o `main` debe cubrir la inyección de instrucciones por el mensaje y por el historial.
