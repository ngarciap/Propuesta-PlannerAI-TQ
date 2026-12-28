# Informes (`/informes/…`)

## Qué hace hoy

- Grupo «Informes» del menú, visible para todos los roles, con cinco opciones:
  - Análisis Corto Plazo (`/informes/analisis-corto-plazo`)
  - Análisis Largo Plazo (`/informes/analisis-largo-plazo`)
  - Gráficas 4 en 1 (`/informes/graficas-4-en-1`)
  - Gráficas 4 en 1 Rx (`/informes/graficas-4-en-1-rx`)
  - Visuales Presidencia (`/informes/visuales-presidencia`)
- También se abren desde las tarjetas del bloque «Informes» del [Inicio](inicio.md).
- Todas muestran «Próximamente»; no consultan datos ni llaman al API. Cualquier otra dirección bajo `/informes` muestra lo mismo.

## Cómo funciona

- Página `src/pages/Proximamente.tsx`, ruta `informes/*` en `App.tsx` y opciones en `menuItems.tsx`.
- Pruebas: `src/components/Layout/MainLayout.test.tsx`, `src/pages/Inicio.test.tsx` y `tests/e2e/inicio.spec.ts`.
