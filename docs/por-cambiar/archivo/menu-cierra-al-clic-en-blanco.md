# Propuesta · El menú lateral se cierra al hacer clic en su parte blanca

- **Estado:** implementada y verificada el 2026-12-21; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable.

## Qué cambia

Hoy el menú lateral solo se cierra con el botón de hamburguesa del Header (en móvil, también con la X y el fondo oscuro). Pasa a cerrarse
también al hacer clic en cualquier zona blanca del propio menú que no sea un enlace ni un botón (el espacio vacío, el logo, los márgenes).

- En escritorio «cerrar» es colapsar a la columna de íconos (`w-20`), igual que hace la hamburguesa.
- En móvil lo oculta, igual que la X.
- Si el menú está colapsado, el clic en su parte blanca lo abre (ajuste pedido por el usuario tras la primera implementación).
- Los enlaces y los grupos del menú se comportan igual que hoy (un grupo se expande sin cerrar el menú).

## Delta de `docs/que-hace/`

- Añade `menu-lateral.md`: no existe descripción del menú; por la regla del peaje se describe lo que hace hoy (grupos expandibles, filtro
  por rol, colapso con la hamburguesa, comportamiento en móvil) más este cambio.

## Alternativas

- **`onClick` en el contenedor del menú, ignorando clics sobre `a` y `button` (elegida):** una sola línea de lógica en `Sidebar.tsx`, reutiliza `onClose`.
- **Colocar un manejador en cada zona blanca:** más código y se desincroniza al agregar elementos.

## Archivos

- `src/components/Layout/Sidebar.tsx`: manejador en el contenedor.
- `src/components/Layout/MainLayout.test.tsx`: una prueba nueva (clic en blanco colapsa; clic en un grupo no).
- `docs/que-hace/menu-lateral.md`.

## Pruebas

`npm test` y una prueba nueva; la existente «navega desde el menú y colapsa la barra lateral» sigue igual.

## Fuera de alcance

Cerrarlo al hacer clic en el contenido principal, y el Header.
