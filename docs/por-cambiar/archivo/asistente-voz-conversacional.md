# Propuesta · Modo conversación por voz en el asistente

- **Estado:** implementada y verificada el 2026-12-17; aprobada por el Líder del proyecto.
- **Tipo:** funcionalidad nueva (amplía la voz de PAN-02; no cambia el backend).

## Qué cambia

Un botón «Conversar» en el panel del asistente activa turnos manos libres: el navegador escucha, la transcripción aparece en la caja
de texto mientras se habla, al detectar el silencio se envía sola por el mismo `enviar` del chat, la respuesta se lee en voz alta y,
al terminar de leerla, vuelve a escuchar. Un segundo toque lo apaga; mientras se lee, otro botón interrumpe la lectura.

Como usa `enviar`, las instrucciones que modifican datos pasan por los mismos agentes y reglas que el chat escrito: las cifras de
SO Móvil entran como pendientes (RN-103) y el resto queda como propuesta que el Planner aprueba. La voz solo cambia el canal.

El dictado actual (micrófono + revisar + Enviar) queda igual; es otro modo, no se reemplaza.

## Delta de `docs/que-hace/`

- Modifica `asistente.md` (párrafo «Voz»).
- Especificación: `PAN-02` suma RN-105 (modo conversación) y CA-02-07; RN-100 no cambia.

## Alternativas

- **Extender `useVoz` con un modo conversación sobre Web Speech (elegida):** sin dependencias ni proveedor nuevo; solo Chrome y Edge, el audio
  lo procesa el navegador (igual que hoy).
- **Azure AI Speech u OpenAI Realtime:** mejor calidad y más navegadores, pero exigen dependencia, recursos y aprobación de RN-41.
  Descartadas por el Líder del proyecto.

## Diseño

- `useVoz.ts`: modo `conversar` con un bucle escuchar → enviar → hablar → escuchar; la escucha no corre mientras se habla (evita
  que el micrófono capte la propia voz). Se detiene con el botón, al cerrar el panel, al desmontar o tras dos escuchas seguidas sin
  voz (`no-speech`), para no dejar el micrófono abierto.
- `PanelAsistente.tsx`: botones «Conversar» e «Interrumpir» con `data-testid`; estado visible («Escuchando», «Pensando», «Hablando»).
- Sin llave del LLM o sin contexto, el modo no arranca (igual que el micrófono hoy).

## Riesgos que el Líder debe conocer

1. **Se omite la revisión previa al envío (RN-34) en este modo.** Un error de transcripción («quince mil» por «cincuenta mil») se aplica como
   cifra pendiente sin revisarse. Mitigaciones existentes: queda pendiente hasta «Guardar», tiene «Revertir» y la respuesta hablada
   repite lo aplicado. No se añade confirmación hablada (decisión del Líder).
2. El audio sale a Google o Microsoft según el navegador. Solo con datos sintéticos hasta que RN-41 apruebe un servicio corporativo.
3. La voz es-CO puede no existir en el equipo: se usa la primera `es-*` disponible.

## Pruebas

- Unitarias (Vitest, reconocimiento y síntesis simulados en la frontera del navegador): el bucle envía al silencio, lee la respuesta,
  vuelve a escuchar, se detiene con el botón, con dos silencios y al interrumpir; no arranca sin contexto.
- E2E (Playwright) del camino feliz con el stack levantado y el LLM falso (`llm-falso.mjs`): se dicta una cifra de SO Móvil, aparece en
  el chat y en la celda pendiente.

## Fuera de alcance

Cambios en el backend; streaming de audio o voz a voz en tiempo real; confirmación hablada; palabra de activación; otros navegadores;
voces de mayor calidad; uso con datos reales.
