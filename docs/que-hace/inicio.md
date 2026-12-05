# Inicio (`/`)

## Qué hace hoy

- Muestra dos botones grandes, uno encima del otro, que ocupan el 80 % del área de contenido:
  - **Planear**, en azul oscuro con letra blanca, lleva al SO Móvil (`/so-movil`). Solo aparece para el rol Planner, el mismo que
    exige esa pantalla.
  - **Informes**, en blanco con borde y letra azul oscuro, aparece para todos y todavía no lleva a ninguna parte (`aria-disabled`,
    «Próximamente»).
- Cada botón tiene un muñeco de palo articulado (codos, rodillas, cabeza y torso) que no se ve hasta que el cursor pasa por encima:
  - Al pasar el cursor entra caminando desde el borde derecho, tres pasos en un segundo, y se detiene.
  - **Planear** (3 s): se pone unas gafas y queda pensativo, con la mano en el mentón y una nube de pensamiento cuyos puntos laten.
  - **Informes** (2,4 s): saca una tablilla y lee: la cabeza recorre las líneas y de vez en cuando pasa la hoja.
  - Al quitar el cursor, el muñeco deshace el recorrido desde donde iba, un poco más rápido, y sale por el borde. Llegar al botón con
    el teclado equivale a pasar el cursor.
  - Con «reducir movimiento» activo en el sistema no hay animación: el muñeco aparece y desaparece en su pose final.

## Cómo funciona

- Página `src/pages/Inicio.tsx`, ruta índice de `App.tsx`. El muñeco es un SVG en línea con una parte (`data-parte`) por articulación;
  `Inicio.css` fija el punto de giro de cada una y el estilo de los botones.
- Las secuencias están en `src/pages/muneco.ts`: una lista de poses en el tiempo (de 0 a 1) que `fotogramas` convierte en los
  fotogramas de cada parte, más los bucles que corren siempre (respirar) y los que arrancan al terminar (pensar, leer).
- Las anima la Web Animations API del navegador, sin dependencias: cada parte tiene una animación en pausa en la pose de reposo; al
  entrar avanza y al salir se reproduce hacia atrás. Las pruebas unitarias simulan esa API en `src/test/setup.ts`, porque jsdom no la
  tiene.
- Pruebas: `src/pages/muneco.test.ts` (armado de fotogramas y secuencias completas), `src/pages/Inicio.test.tsx` (navegación, rol,
  avance y regreso de la animación, movimiento reducido) y `tests/e2e/inicio.spec.ts` (animación en el navegador real y del inicio al
  SO Móvil).
