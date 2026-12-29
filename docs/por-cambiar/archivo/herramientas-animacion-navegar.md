# Propuesta · Animación y explicación de la herramienta «navegar»

- **Estado:** implementada el 2026-12-29; plan aprobado por el usuario.
- **Tipo:** cambio de una funcionalidad existente.

## Qué cambia

En `/herramientas`, al señalar o enfocar la tarjeta de `navegar`, el recuadro crece con una animación de lo que hace y una explicación más larga.

## Delta de `docs/que-hace/`

- Modifica `herramientas.md`.
- Especificación: `PAN-10` añade RN-152 y CA-10-02.

## Alternativas

- **SVG animado con CSS (elegida):** usa los colores de la aplicación y no agrega dependencias.
- **GIF o video:** pesa más y hay que regrabarlo si cambia la interfaz.
- **Librería de animación:** una dependencia innecesaria para una secuencia corta.

## Fuera de alcance

El detalle de las otras 24 herramientas, el backend y el estado disponible o planeada.
