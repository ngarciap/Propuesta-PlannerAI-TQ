# Asistente (panel lateral, en todas las pantallas)

Especificación: PAN-02 en `especificaciones/`. Decisiones de arquitectura: [ADR 0007](../adr/0007-agentes-de-ia-en-capas.md) (agentes),
[ADR 0003](../adr/0003-orquestador-y-voz-del-asistente.md) (voz) y [ADR 0005](../adr/0005-llm-para-cifras-del-asistente.md) (proveedor).

## Qué hace hoy

- El botón del asistente (un recuadro con «AI» y un destello, `components/Common/IconoAsistente.tsx`), junto a la campana, abre y cierra un panel a la derecha que empuja el contenido (en móvil ocupa la pantalla).
  Solo lo tiene el rol Planner. La aplicación recuerda en el navegador si quedó abierto (`localStorage`, clave `asistente-abierto`).
- Arriba del chat se lee el plan sobre el que trabaja: el contexto de Planeación, el del mercado filtrado en SO Móvil (año siguiente) o,
  en otras pantallas, el último usado. Sin ninguno, explica que abra Planeación desde SOMóvil o Planeación Tabular y no deja escribir.
- Un Orquestador de IA entiende cada mensaje y lo delega (RN-97). Cada respuesta dice qué agente actuó y con qué herramienta, por ejemplo
  «Planificador → Fijar celdas».
  - **Analista:** mercado, competidores, explicación del forecast, viabilidad de una participación y cobertura histórica sugerida. No tiene
    herramientas que cambien el plan.
  - **Planificador:** fijar cifras, copiar el forecast, fijar una meta de período, marcas foco, modo de cálculo y eventos.
  - Un mensaje puede pedir un cambio y un análisis: responden los dos agentes.
- Todo cambio válido entra al plan al instante como pendiente, en amarillo, hasta «Guardar» ([Guardar y deshacer](guardar-planes.md)), con
  una línea que dice qué quedó y «Revertir» (RN-103). Si la simulación no es válida no se aplica y se lee el motivo. Si el mensaje pide varios
  cambios y uno no se puede hacer, no se aplica ninguno.
- Si el plan cambió mientras el asistente respondía, o ya no es el que se ve, lo pedido queda como propuesta con su impacto y espera
  «Aprobar» o «Rechazar» (RN-54). Solo se aprueba o revierte lo que es del plan que se ve.
- **Fijar cifras** (RN-102, RN-104, RN-135): mercado, participación, evacuación o cobertura, en meses sueltos, la misma cifra en cada mes
  abierto, o el total de un trimestre o del año.
  - El total de mercado o evacuación se reparte entre los meses abiertos en proporción a lo que se ve. En participación y cobertura el
    valor del período se pone en cada mes abierto.
  - El crecimiento, solo de mercado y evacuación, se mide contra el mismo período de la Nueva Proyección del año en curso, con el
    escenario y los estimados de la pantalla. En Planeación no se puede pedir.
  - Las cifras van en la unidad de la pantalla: millones de pesos en Colombia y miles de dólares en los demás países; «40 mil millones»
    entra como 40.000. Una cifra sin variable es del mercado.
  - Varios períodos en un mensaje se aplican juntos; si repiten meses, no se aplica ninguno.
- **Copiar el forecast** (RN-133): fija los meses abiertos con el forecast vigente en el mercado filtrado y sus marcas TQ, en toda la línea, o
  solo en la marca y los meses que se nombren. Sin variable, la pregunta. «Todas» fija mercado, evacuación y cobertura, y la participación
  se calcula de ellas.
- **Fijar una participación** muestra además su viabilidad, que alerta pero no impide aplicarla (RN-57).
- Trabaja solo sobre lo que se ve. Si el mensaje nombra otro país, línea, tipo de venta o año, lo dice y no cambia nada. Si falta el mercado
  o la marca y hay varios, los pregunta con sus opciones, aunque el modelo haya supuesto uno.
- Entiende mensajes que continúan la conversación («también el SOM», «y en abril 600», «aplícala») (RN-137).
- Un saludo, un «gracias» o algo ajeno a la planeación reciben una frase fija (RN-106). El modelo nunca escribe texto para el Planner.
- Sin llave o con el proveedor caído, dice que no está disponible y no cambia nada (RN-136).
- La conversación, las propuestas y los gráficos fijados se conservan al cambiar de pantalla; se pierden al recargar la página.
- Voz: el micrófono dicta en español (es-CO) en la caja de texto y el Planner revisa y envía; con «leer en voz alta» activo, las
  respuestas se leen. Usa la Web Speech API del navegador: solo Chrome y Edge, y el audio lo procesa el proveedor del navegador. En otros
  navegadores el micrófono queda deshabilitado.
- Conversación por voz (RN-105): el botón «Conversar» escucha, muestra lo dicho en la caja de texto y, al callar, lo envía solo por el mismo
  camino del chat escrito. Lee la respuesta en voz alta (voz es-CO
  o la primera en español del equipo) y vuelve a escuchar; mientras lee aparece «Interrumpir». Termina con el mismo botón, al cerrar el
  panel, tras dos escuchas seguidas sin voz, sin permiso de micrófono o si el mensaje falla. No pide revisar antes de enviar. Con la
  conversación activa el micrófono de dictado queda deshabilitado.

## Cómo funciona

- `POST /api/Asistente/mensaje` recibe el contexto, las operaciones del plan, el mensaje, el historial y, desde SO Móvil, el mercado
  filtrado, el escenario y los planes del año en curso. Devuelve el texto, las acciones (agente, herramienta y parámetros), la propuesta
  simulada, la viabilidad y los gráficos. No guarda nada: el historial lo lleva el navegador.
- `modules/asistente/service.py` llama al Orquestador, luego a los agentes delegados, y arma la respuesta. El agente recibe el mensaje
  literal, o la parte que le toca si el mensaje es mixto. Si el mensaje continúa la conversación, recibe además el último turno con acciones.
- `modules/asistente/herramientas.py` tiene las herramientas de cada agente con su contrato. Valida filtros, mercado y marca, y calcula con el
  motor de `modules/planeacion`. Agregar una herramienta es agregarla ahí a su agente.
- `modules/asistente/llm.py` llama al proveedor y obliga al modelo a responder con una herramienta. Una llamada que no cumple el contrato se
  devuelve al agente con su error, una sola vez.
- Al proveedor salen el mensaje, los filtros, los mercados y marcas TQ que se ven, los meses abiertos y los últimos seis mensajes con la
  herramienta y los parámetros usados. Se configura con `BE_LLM_API_KEY`, `BE_LLM_MODELO`, `BE_LLM_BASE_URL` (https salvo en la máquina
  local) y `BE_LLM_TIMEOUT` (`.env.example`). Hoy usa una cuenta propia, solo con datos sintéticos.
- En el navegador, `AsistenteProvider` (dentro de `PlanesProvider`) guarda el contexto activo, los mensajes, las propuestas y los gráficos
  fijados. Las pantallas publican su contexto con `usePublicarContexto`; Planeación y SO Móvil se recalculan cuando cambia el plan.
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`.
- Pruebas: `tests/modules/asistente/` con un proveedor falso por agente, `PanelAsistente.test.tsx` y `tests/e2e/so-movil.spec.ts` con
  `tests/e2e/llm-falso.mjs`.

## Dudas

- RN-41 sigue abierta: qué modelo de lenguaje y qué servicio de voz corporativo se usarán (la cuenta propia es temporal).
- El modelo real no es determinista y ninguna prueba automática lo cubre. En la revisión manual, «ahora solo marzo del mercado», después de
  copiar el forecast, volvió a preguntar la variable.
- En SO Móvil con «(Todos)» el panel conserva el último plan que se vio (RN-99) y el asistente pregunta el mercado.
- En la conversación por voz un error de transcripción se aplica sin revisión previa: queda pendiente hasta «Guardar» y se puede revertir.
- Las cifras de un reparto o de una copia del forecast quedan como números por mes: si después cambia el forecast, esos meses no se mueven.
