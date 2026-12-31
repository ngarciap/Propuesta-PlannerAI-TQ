# Menú lateral

## Qué hace hoy

- Aparece a la izquierda en todas las pantallas con el logo y las opciones del menú que el rol del usuario puede ver (una opción con
  grupo se oculta si el rol no ve ninguno de sus hijos).
- Orden: Inicio; el grupo **Chats**, solo para el Planner; el grupo **Planeación** (Gráfica, SOMóvil, Tabla y [Viabilidad](viabilidad.md)); el grupo
  **[Informes](informes.md)**; y el grupo **Configuración**
  ([Catálogo Herramientas](herramientas.md), [Configuración meses](configuracion.md),
  [MER de la App](mer.md), [Patrón de Diapositivas](patron-de-diapositivas.md) y HealthCheck). El Planner ve Planeación y Catálogo Herramientas; el
  Administrador, Configuración meses, MER de la App, Patrón de Diapositivas y HealthCheck. Inicio y los informes los ven todos.
- **Chats** lista hasta cinco conversaciones con el [asistente](asistente.md), la más reciente primero, y resalta la abierta. Un clic la abre en el
  panel derecho sin cambiar de pantalla. «⋯» muestra «Renombrar» y «Eliminar», que pide confirmar. Si no se pueden guardar, lo dice debajo.
- Al abrir el menú los grupos están desplegados, y un clic en su nombre los pliega o despliega. No se recuerda al recargar. Un grupo plegado, o el menú
  colapsado, resalta el grupo de la pantalla actual.
- Con el menú colapsado solo se ve el ícono de cada grupo; un clic en él abre el menú con ese grupo desplegado.
- El encabezado y el título de la pestaña incluyen el grupo: «Planeación > Tabla».
- En escritorio ocupa el alto de la pantalla y se queda fijo al bajar por la página; si sus opciones no caben, se desplaza por dentro.
- En escritorio está colapsado a una columna de íconos al entrar o recargar; la hamburguesa del Header lo alterna entre abierto y
  colapsado, y se queda así al cambiar de pantalla.
  Un clic en su parte blanca (el espacio vacío, el logo o los márgenes, sin tocar una opción) hace lo mismo: lo colapsa si
  está abierto y lo abre si está colapsado.
- Al colapsar o abrir, los íconos y el logo no se mueven: el ancho del menú se anima y los textos aparecen o se desvanecen (con un
  pequeño retraso al abrir, para no verse cortados).
- En móvil (menos de 768 px) empieza oculto y se abre con la hamburguesa sobre un fondo oscuro. Se cierra con la X, con un clic en
  el fondo oscuro, con un clic en su parte blanca (abierto) o al elegir una opción.
- Al cambiar el tamaño de la ventana conserva su estado; solo se cierra al pasar de escritorio a móvil o al revés.

## Cómo funciona

- `src/components/Layout/Sidebar.tsx` (opciones, filtro por rol, clic en blanco) y `MainLayout.tsx` (estado abierto/colapsado); las
  opciones salen de `menuItems.tsx` y los chats, de `ListaChats.tsx`.
- Pruebas: `src/components/Layout/MainLayout.test.tsx` y `src/modules/planeacion/pages/useChats.test.tsx`.
