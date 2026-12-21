# Propuesta · Varios períodos en un mismo mensaje del asistente

- **Estado:** implementada y verificada el 2026-12-21; aprobada por el Planner (opción A y rechazo de solapamientos).
- **Tipo:** funcionalidad (amplía RN-104 del agente «Cifras»).

## Qué cambia

La herramienta `fijar_cifras_mercado` recibe una lista `periodos` (trimestre o año, con total o crecimiento) además de los meses sueltos
en `valores`. El servidor calcula cada período con la lógica existente y entrega una sola `FijarCeldas`.

## Delta de `docs/que-hace/`

- Modifica `asistente.md`.

## Alternativas

- Lista `periodos` en la misma herramienta (elegida): una validación y una operación.
- Varias llamadas a la herramienta por mensaje: obliga a fusionar operaciones y es más frágil.

## Decisiones aprobadas

Los períodos que repiten meses se rechazan; si uno falla no se aplica ninguno.

## Fuera de alcance

Varios mercados por mensaje, UI, otras herramientas.
