# Inicio (`/`)

## Qué hace hoy

- Al rol Planner le muestra tres tarjetas, en este orden, cada una con una ilustración decorativa (no son cifras), qué se planea, a qué nivel y qué
  compara o incluye. Toda la tarjeta es un enlace:
  - **Planeación desde la Gráfica** lleva a la [Gráfica](grafica.md) (`/grafica`).
  - **Planeación desde SOMóvil** lleva a [SO Móvil](so-movil.md) (`/so-movil`). Su ilustración evoca esa hoja: columnas separadas, los meses
    en el medio, trimestres resaltados y la Nueva Proyección destacada.
  - **Planeación Tabular** lleva al [espacio de planeación](espacio-de-planeacion.md) (`/planeacion`).
- Arriba de las tarjetas, el Planner ve cuántos planes guardados tienen cifras. Si no hay ninguno o no se pudieron cargar, no se muestra.
- Debajo, separado de la planeación por una línea divisoria y en un panel de fondo claro, el bloque **Informes** muestra una tarjeta
  más pequeña, con una ilustración decorativa propia (no son cifras), por cada opción del grupo [Informes](informes.md) del menú, que lleva a su página. Aparece para todos los roles y es lo único que ve quien no es Planner.
  El encabezado del bloque dice «Próximamente», porque los informes todavía no tienen contenido.
- Al pasar el cursor o llegar con el teclado cambian el borde y la sombra de la tarjeta; el teclado además muestra un borde de foco.
- Las tarjetas van lado a lado si el área de contenido tiene espacio; en móvil o con el asistente abierto pueden quedar una debajo de otra.

## Cómo funciona

- Página `src/pages/Inicio.tsx`, ruta índice de `App.tsx`. El contenido de las tarjetas de planeación es fijo y está en esa página;
  el nombre, el ícono y la ruta de cada informe salen de `menuItems.tsx`, y su
  ilustración se asocia por la ruta en `Inicio.tsx`.
- La cantidad de planes sale de lo que `PlanesProvider` ya cargó ([Guardar y deshacer](guardar-planes.md)); el inicio no llama al API.
- Pruebas: `src/pages/Inicio.test.tsx` (navegación, informes, rol y planes guardados) y `tests/e2e/inicio.spec.ts` (del inicio a cada pantalla y a un informe).
