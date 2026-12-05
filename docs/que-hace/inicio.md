# Inicio (`/`)

## Qué hace hoy

- Bajo el título de bienvenida muestra dos botones grandes, uno encima del otro:
  - **Planear** lleva al SO Móvil (`/so-movil`). Solo aparece para el rol Planner, el mismo que exige esa pantalla.
  - **Informes** aparece para todos y todavía no lleva a ninguna parte (`aria-disabled`, «Próximamente»).
- Al pasar el cursor sobre un botón, o al llegar a él con el teclado, un muñeco de palo se levanta desde el borde inferior y se estira
  con los brazos en alto. En Planear se pone unas gafas y se lleva la mano al mentón, pensativo. En Informes saca una tabla pequeña y
  lee, moviendo la cabeza de un lado a otro sin parar. Con «reducir movimiento» activo en el sistema, el muñeco aparece ya en su pose
  final, sin animación.

## Cómo funciona

- Página `src/pages/Inicio.tsx`, ruta índice de `App.tsx`. El muñeco es un SVG en línea y la animación es solo CSS
  (`src/pages/Inicio.css`), sin dependencias.
- Pruebas: `src/pages/Inicio.test.tsx` (navegación y visibilidad por rol) y `tests/e2e/inicio.spec.ts` (del inicio al SO Móvil).
