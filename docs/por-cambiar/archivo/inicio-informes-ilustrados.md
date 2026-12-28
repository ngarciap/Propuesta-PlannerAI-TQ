# Propuesta · Informes ilustrados y separados de la planeación en el inicio

- **Estado:** implementada el 2026-12-28; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable (solo visual).

## Qué cambia

Se conservan las tres tarjetas de planeación y las cinco de informes, con sus enlaces.

- **Separación:** una línea divisoria con más espacio entre la planeación y el bloque de informes. El título «Informes» pasa al mismo
  tamaño que «¿Qué va a planear hoy?», para que se lean como dos secciones. El panel de fondo claro se conserva.
- **Gráfico por tarjeta:** cada informe lleva arriba una ilustración propia y debajo su ícono, nombre y flecha:
  - Análisis Corto Plazo: barras de pocos meses con una línea que sube.
  - Análisis Largo Plazo: área de varios años con la tendencia punteada.
  - Gráficas 4 en 1: cuatro gráficos pequeños en cuadrícula.
  - Gráficas 4 en 1 Rx: la misma cuadrícula, en otro tono y con una cápsula al centro.
  - Visuales Presidencia: una diapositiva con anillo y barras.
- Las ilustraciones usan fondo claro y trazos de color, más bajas que las de planeación (fondo oscuro), para distinguir las secciones.
  Son decorativas, sin cifras, y los lectores de pantalla las omiten.

## Delta de `docs/que-hace/`

- Modifica `inicio.md`: la división y la ilustración de cada informe.

## Alternativas

- **SVG propios con los tokens de color (elegida):** es el patrón de las tarjetas actuales y no agrega dependencias.
- **Gráficas reales con ECharts:** los informes no tienen datos todavía; mostrarían cifras inventadas.

## Archivos

- `src/pages/Inicio.tsx`: las ilustraciones, asociadas a cada informe por su ruta, y la división.
- `src/pages/Inicio.test.tsx`: cada informe del menú tiene su ilustración, para que uno nuevo no quede sin ella.
- `docs/que-hace/inicio.md`.

## Verificación

`npm test`, `npm run lint`, `npm run build`, `npm run test:e2e -- inicio` y revisión visual en escritorio, tableta, móvil y con el
asistente abierto. No cambia ni se elimina ninguna prueba existente.

## Fuera de alcance

El contenido de los informes, el menú lateral y las tarjetas de planeación.
