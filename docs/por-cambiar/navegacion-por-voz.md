# Propuesta · Filtros únicos, botón «Hablar» o «Escribir» y navegación por voz

- **Estado:** aprobada por el usuario el 2026-12-28. Fase 1 implementada; la fase 2 empieza cuando el usuario pruebe la fase 1.
- **Tipo:** funcionalidad (RF-45, RN-139 a RN-144).

## Qué cambia

1. La Tabla usa los mismos filtros de la Gráfica y SOMóvil, y se pasa entre las tres sin perder lo digitado.
2. El botón del asistente ofrece «Hablar», sin abrir el panel, o «Escribir», que lo abre. «Conversar» sale del panel.
3. Fase 1: con «Hablar», el Orquestador abre pantallas y aplica filtros.
4. Fase 2: una misma orden navega y además cambia una cifra o pregunta algo.

## Ajuste del 2026-12-29, pedido por el usuario

- La fase 1 no incluía los controles de la vista: «muestra el forecast» no hacía nada. Se agregan el forecast de la Gráfica, los dashboards de
  la Tabla y «volver a la cuadrícula» (RN-144). Alternativa descartada: una herramienta por control, que alarga el prompt sin separar permisos.
- Se probaron 24 frases con `claude-haiku-5-5` y datos sintéticos: todas llegaron al agente correcto.

## Delta de `docs/que-hace/`

- Modifica `asistente.md`, `espacio-de-planeacion.md`, `grafica.md`, `so-movil.md`, `guardar-planes.md` y `herramientas.md`.
- Especificación: PRD v0.2; PAN-01, PAN-02, PAN-09, PAN-10, PAN-11 y reglas generales. Decisión: ADR 0008.

## Alternativas

- Herramienta del Orquestador (elegida), un agente aparte o un agente que pulsa controles: ADR 0008.
- Año y Escenario comunes a las tres pantallas: descartado. La Gráfica y SOMóvil muestran los dos años, y la Tabla parte del forecast, no de un escenario.

## Pruebas

- Unitarias del servidor y del navegador por regla, y E2E de CA-01-04, CA-02-14 a CA-02-19 y CA-09-34 con voz y modelo simulados.
- El modelo real y el micrófono los prueba el usuario en Chrome.

## Fuera de alcance

Simular clics, guardar o descartar por voz y dependencias nuevas.
