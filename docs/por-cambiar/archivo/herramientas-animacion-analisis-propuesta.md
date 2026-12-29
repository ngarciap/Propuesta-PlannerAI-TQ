# Propuesta · Animación y explicación de las herramientas de Análisis y Propuesta

- **Estado:** implementada el 2026-12-29; plan y textos aprobados por el usuario.
- **Tipo:** cambio de una funcionalidad existente.

## Qué cambia

En `/herramientas`, las 8 herramientas disponibles de Análisis y Propuesta tienen el mismo detalle que `navegar`: una animación y una
explicación más larga. Todas esperan 0,2 segundos antes de abrirse, para que no salten al pasar de largo con el ratón.

## Delta de `docs/que-hace/`

- Modifica `herramientas.md`.
- Especificación: `PAN-10` ajusta RN-152 y CA-10-02.

## Alternativas

- **Pasos de animación compartidos (elegida):** todas las animaciones usan las mismas reglas de `index.css`, también `navegar`.
- **Reglas propias por herramienta:** repite la misma secuencia nueve veces.

## Fuera de alcance

`consultar_mercado` y `explicar_forecast`, disponibles en otras familias; las herramientas planeadas y el backend.
