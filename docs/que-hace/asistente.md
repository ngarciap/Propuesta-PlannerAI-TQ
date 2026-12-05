# Asistente (panel lateral, en todas las pantallas)

Especificación: PAN-02 (RN-50 a RN-58, RN-97 a RN-100, CA-02-01) en `especificaciones/`. Decisión de arquitectura:
[ADR 0003](../adr/0003-orquestador-y-voz-del-asistente.md).

## Qué hace hoy

- El botón del asistente (un recuadro con «AI» y un destello, `components/Common/IconoAsistente.tsx`), junto a la campana, abre y cierra un panel a la derecha que empuja el contenido (en móvil ocupa la pantalla).
  Solo lo tiene el rol Planner. La aplicación recuerda en el navegador si quedó abierto (`localStorage`, clave `asistente-abierto`).
- Arriba del chat se lee el plan sobre el que trabaja: el contexto de Planeación, el del mercado filtrado en SO Móvil (año siguiente) o,
  en otras pantallas, el último usado. Sin ninguno, explica que abra Planeación o SO Móvil y no deja escribir.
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
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`.

## Dudas

- RN-41 sigue abierta: qué modelo de lenguaje y qué servicio de voz corporativo se usarán.
