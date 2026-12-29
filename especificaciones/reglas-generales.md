# Reglas generales

- **RN-30** 🟩 [técnica] Seguridad por país, línea y marca según el rol; los agentes heredan los permisos del Planner que conversa con ellos.
- **RN-31** 🟩 [técnica] Todo cambio queda auditado: usuario o agente, celda, valor anterior y nuevo, método, justificación y fecha.
- **RN-32** 🟩 Nada de lo que hacen los agentes llega a la base sin que el Planner pulse «Guardar» (RN-93). Lo que piden entra al plan como pendiente al instante (RN-103), se ve en pantalla y se puede revertir.
- **RN-33** 🟩 Los agentes no inventan cifras: todo número que muestran sale de una consulta o un cálculo con fuente, fecha de corte y versión.
- **RN-34** 🟩 Una instrucción por voz que cambia cifras siempre pide confirmación explícita del Planner, hablada o en pantalla.
- **RN-35** 🟩 Las visualizaciones de los agentes son especificaciones de gráfico que la interfaz pinta con ECharts; nunca código libre.
- **RN-36** 🟩 [técnica] Metas de respuesta, por validar en la PoC: edición < 100 ms visual; recálculo de una marca–país < 2 s; carga de la cuadrícula < 2 s; búsqueda universal < 500 ms; primera respuesta del asistente < 3 s; dashboard del agente < 8 s con avance visible.
- **RN-37** 🟩 Cualquier cambio se puede deshacer o revertir.
- **RN-38** 🟩 La aplicación recuerda el último contexto, los filtros y los dashboards de cada usuario.
- **RN-39** 🟩 Etiquetas y mensajes en lenguaje del Planner, sin jerga técnica.
- **RN-40** 🟩 [técnica] Los agentes de IA pasan la auditoría `tq-ciber-audit-projectia` (prompt injection incluido) sin hallazgos críticos ni altos antes de cada PR a `pruebas` o `main`.
- **RN-41** ❓ [técnica] ¿Qué modelo de lenguaje y de voz se usará y bajo qué políticas de datos corporativas? Mientras no se apruebe, la voz usa la del navegador como supuesto (RN-100) y los agentes del asistente (RN-97) usan un modelo de la cuenta propia del desarrollador, solo con datos sintéticos (aprobado el 2026-12-17 y ampliado a todos los agentes el 2026-12-28).
- **RN-92** 🟩 Lo que el Planner digita en el plan (cuadrícula de PAN-01 y Nueva Proyección de PAN-09) se recalcula al instante pero queda pendiente, con la celda en amarillo claro, hasta que presiona «Guardar». «Guardar (N)» cuenta un cambio por cada mes fijado y uno por cada otra operación del plan (un reparto de trimestre son 3 cambios) — porque es lo que el Planner ve en amarillo.
- **RN-93** 🟩 «Guardar» guarda en la base de datos el plan que se ve, con quién y cuándo; al abrir la aplicación se carga lo guardado, y cerrar la pestaña con cambios pendientes pide confirmación.
- **RN-94** 🟩 «Deshacer» descarta de una vez todo lo digitado sin guardar del plan que se ve y lo deja como está guardado en la base, con los mismos filtros. No hay historial de ediciones: lo guardado se cambia editándolo de nuevo y guardando.
- **RN-95** 🟩 [técnica] Si otro Planner guardó el mismo plan después de que este lo abrió, el guardado se rechaza con el motivo, no se guarda ningún plan de esa vez y lo digitado sigue pendiente — porque guardar encima borraría en silencio el trabajo del otro.
- **RN-101** 🟩 Solo se edita el plan que se ve. Cambiar un filtro o ir a otra pantalla con cambios sin guardar avisa «Si no guarda, lo que hizo en esta pantalla se perderá»: con «Continuar sin guardar» lo no guardado se descarta; con «Seguir editando» todo queda como estaba. Lo no guardado no se conserva en ningún otro lado. Excepción: entre SO Móvil, la Gráfica y la Tabla se pasa sin aviso y lo no guardado sigue pendiente — porque son tres vistas del mismo plan con los mismos filtros (RN-121).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-05 | RN-92 a RN-95: cambios pendientes, Guardar y Deshacer | Pedido del Planner | — | Líder del proyecto |
| 0.3 | 2026-12-05 | RN-41 anota el enrutador por reglas y la voz del navegador | Pedido del Planner | — | Líder del proyecto |
| 0.4 | 2026-12-05 | RN-93 guarda solo el plan que se ve; RN-94 «Deshacer» vuelve a lo guardado de una vez; RN-101 aviso al cambiar de filtro o de pantalla sin guardar | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-17 | RN-41 anota la excepción de RN-102 | Pedido del Planner | — | Líder del proyecto |
| 0.6 | 2026-12-17 | RN-32 se precisa: la excepción de RN-103 aplica las cifras de un mercado al plan al instante; «Guardar» sigue siendo la aprobación final | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-17 | RN-92: «Guardar (N)» cuenta meses fijados y otras operaciones | Pedido del Planner | — | Líder del proyecto |
| 0.8 | 2026-12-28 | RN-101: entre SO Móvil y la Gráfica se pasa sin aviso y sin perder lo no guardado | Pedido del Planner | — | Líder del proyecto |
| 0.9 | 2026-12-28 | RN-32: la copia del forecast (RN-133) también entra al plan al instante | Pedido del Planner | — | Líder del proyecto |
| 0.10 | 2026-12-28 | RN-32: todo lo que pide el Planner al asistente entra al plan al instante; RN-41: los agentes de IA reemplazan el enrutador por reglas | Pedido del Planner | — | Líder del proyecto |
| 0.11 | 2026-12-28 | RN-101: la Tabla también se abre sin aviso desde la Gráfica y SO Móvil | Pedido del Planner | — | Líder del proyecto |
