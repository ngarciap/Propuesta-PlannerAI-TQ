# Menú lateral

## Qué hace hoy

- Aparece a la izquierda en todas las pantallas con el logo y las opciones del menú que el rol del usuario puede ver (una opción con
  grupo se oculta si el rol no ve ninguno de sus hijos).
- En escritorio está abierto al entrar; la hamburguesa del Header lo alterna entre abierto y colapsado a una columna de íconos.
  Un clic en su parte blanca (el espacio vacío, el logo o los márgenes, sin tocar una opción) hace lo mismo: lo colapsa si
  está abierto y lo abre si está colapsado.
- Al colapsar o abrir, los íconos y el logo no se mueven: el ancho del menú se anima y los textos aparecen o se desvanecen (con un
  pequeño retraso al abrir, para no verse cortados).
- En móvil (menos de 768 px) empieza oculto y se abre con la hamburguesa sobre un fondo oscuro. Se cierra con la X, con un clic en
  el fondo oscuro, con un clic en su parte blanca (abierto) o al elegir una opción.
- Al cambiar el tamaño de la ventana se colapsa u oculta según el ancho.

## Cómo funciona

- `src/components/Layout/Sidebar.tsx` (opciones, filtro por rol, clic en blanco) y `MainLayout.tsx` (estado abierto/colapsado); las
  opciones salen de `menuItems.tsx`.
- Pruebas: `src/components/Layout/MainLayout.test.tsx`.
