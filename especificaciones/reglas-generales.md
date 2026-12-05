# Reglas generales

- **RN-30** 🟩 [técnica] Seguridad por país, línea y marca según el rol; los agentes heredan los permisos del Planner que conversa con ellos.
- **RN-31** 🟩 [técnica] Todo cambio queda auditado: usuario o agente, celda, valor anterior y nuevo, método, justificación y fecha.
- **RN-32** 🟩 Los agentes solo proponen; nunca escriben en el plan sin la aprobación del Planner.
- **RN-33** 🟩 Los agentes no inventan cifras: todo número que muestran sale de una consulta o un cálculo con fuente, fecha de corte y versión.
- **RN-34** 🟩 Una instrucción por voz que cambia cifras siempre pide confirmación explícita del Planner, hablada o en pantalla.
- **RN-35** 🟩 Las visualizaciones de los agentes son especificaciones de gráfico que la interfaz pinta con ECharts; nunca código libre.
- **RN-36** 🟩 [técnica] Metas de respuesta, por validar en la PoC: edición < 100 ms visual; recálculo de una marca–país < 2 s; carga de la cuadrícula < 2 s; búsqueda universal < 500 ms; primera respuesta del asistente < 3 s; dashboard del agente < 8 s con avance visible.
- **RN-37** 🟩 Cualquier cambio se puede deshacer o revertir.
- **RN-38** 🟩 La aplicación recuerda el último contexto, los filtros y los dashboards de cada usuario.
- **RN-39** 🟩 Etiquetas y mensajes en lenguaje del Planner, sin jerga técnica.
- **RN-40** 🟩 [técnica] Los agentes de IA pasan la auditoría `tq-ciber-audit-projectia` (prompt injection incluido) sin hallazgos críticos ni altos antes de cada PR a `pruebas` o `main`.
- **RN-41** ❓ [técnica] ¿Qué modelo de lenguaje y de voz se usará y bajo qué políticas de datos corporativas? Mientras no se apruebe, el asistente del MOCK responde con guiones fijos sobre datos sintéticos.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
