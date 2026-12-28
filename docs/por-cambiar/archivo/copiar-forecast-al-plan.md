# Propuesta · Copiar el forecast al plan desde el asistente

- **Estado:** implementada; aprobada por el Planner el 2026-12-28.
- **Tipo:** funcionalidad (RN-133, usa la operación `fijar_celdas`).

## Qué cambia

El agente «Copiar forecast» pregunta la variable (mercado, participación, evacuación, cobertura o todas) y fija los meses abiertos
del plan que se ve con el forecast vigente.

## Delta de `docs/que-hace/`

- Modifica `asistente.md`.

## Alternativas

- Generar operaciones `fijar_celdas` con las cifras del forecast (elegida): no cambia el motor ni los planes guardados.
- Una operación que lea el forecast en vivo: cambia el formato de los planes guardados y los objetivos se moverían con cada forecast.

## Decisiones aprobadas

- Solo el año del plan en pantalla.
- «Todas» incluye la cobertura.
- Se aprobó como propuesta con aprobación; el 2026-12-28 el Planner pidió aplicarla al instante, porque ya revisa antes de «Guardar».

- Ajuste del 2026-12-28: el tema sigue abierto después de copiar y «SOM» es participación.

## Fuera de alcance

Copiar entre meses, marcas o escenarios, elegir meses sueltos y botones de respuesta rápida.
