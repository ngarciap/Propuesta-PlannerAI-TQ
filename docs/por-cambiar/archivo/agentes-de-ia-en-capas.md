# Propuesta · Agentes de IA en capas para el asistente

- **Estado:** implementada; aprobada por el Planner el 2026-12-28.
- **Tipo:** funcionalidad (RN-97, RN-102, RN-103, RN-136, RN-137) y arquitectura ([ADR 0007](../../adr/0007-agentes-de-ia-en-capas.md)).

## Qué cambia

Un Orquestador de IA reemplaza el enrutador por palabras clave y delega en un Analista, que solo consulta, y un Planificador, que cambia el
plan con herramientas tipadas.

## Delta de `docs/que-hace/`

- Modifica `asistente.md` y `herramientas.md`.

## Decisiones aprobadas

- Se eliminan las reglas por palabras; sin proveedor el asistente no está disponible.
- El proveedor recibe los últimos seis mensajes con la herramienta y los parámetros usados, sin resultados ni cifras calculadas.
- Todas las herramientas aplican al instante; la aprobación es «Guardar».

## Fuera de alcance

Las herramientas del PRD que siguen planeadas, la auditoría en base de datos, la voz corporativa y los datos reales (RN-41).
