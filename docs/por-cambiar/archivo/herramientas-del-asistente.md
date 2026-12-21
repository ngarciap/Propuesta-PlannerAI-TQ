# Propuesta · Pantalla «Herramientas del asistente»

- **Estado:** implementada y verificada el 2026-12-21; opción A aprobada por el usuario.
- **Tipo:** funcionalidad nueva.

## Qué cambia

Una pantalla `/herramientas` para el Planner con el catálogo de 24 herramientas del PRD §10: total, disponibles, planeadas y una descripción por herramienta.

## Delta de `docs/que-hace/`

- Añade `herramientas.md`.
- Especificación: añade `PAN-10`.

## Alternativas

- **Catálogo fijo con estado por herramienta (elegida):** responde al PRD sin mentir sobre lo construido.
- **Solo las construidas:** deja fuera lo que el PRD promete.
- **Leer el PRD en ejecución:** frágil y acopla la app a un documento.

## Fuera de alcance

Ejecutar herramientas, construir las planeadas, editar el catálogo.
