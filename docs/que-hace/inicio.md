# Inicio (`/`)

## Qué hace hoy

- Muestra dos botones grandes, planos y uno encima del otro, que ocupan el 80 % del área de contenido:
  - **Planear**, en azul oscuro con letra blanca, lleva al SO Móvil (`/so-movil`). Solo aparece para el rol Planner, el mismo que
    exige esa pantalla.
  - **Informes**, en blanco con borde y letra azul oscuro, aparece para todos y todavía no lleva a ninguna parte (`aria-disabled`,
    «Próximamente»).
- Al pasar el cursor o llegar con el teclado, el botón solo cambia de color; el teclado además muestra un borde de foco.

## Cómo funciona

- Página `src/pages/Inicio.tsx`, ruta índice de `App.tsx`; los estilos de los botones están en `Inicio.css`.
- Pruebas: `src/pages/Inicio.test.tsx` (navegación y rol) y `tests/e2e/inicio.spec.ts` (del inicio al SO Móvil).
