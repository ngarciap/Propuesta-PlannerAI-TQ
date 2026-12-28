# Inicio (`/`)

## Qué hace hoy

- Al rol Planner le muestra tres tarjetas, cada una con una ilustración decorativa (no son cifras), qué se planea, a qué nivel y qué
  compara o incluye. Toda la tarjeta es un enlace:
  - **Planeación SOMóvil** lleva a [SO Móvil](so-movil.md) (`/so-movil`).
  - **Planeación Tabla** lleva al [espacio de planeación](espacio-de-planeacion.md) (`/planeacion`).
  - **Gráfica** lleva a la [Gráfica](grafica.md) (`/grafica`).
- Arriba de las tarjetas, el Planner ve cuántos planes guardados tienen cifras. Si no hay ninguno o no se pudieron cargar, no se muestra.
- **Informes** es una franja que aparece para todos los roles y todavía no lleva a ninguna parte («Próximamente»). Es lo único que ve
  quien no es Planner.
- Al pasar el cursor o llegar con el teclado cambian el borde y la sombra de la tarjeta; el teclado además muestra un borde de foco.
- Las tarjetas van lado a lado si el área de contenido tiene espacio; en móvil o con el asistente abierto pueden quedar una debajo de otra.

## Cómo funciona

- Página `src/pages/Inicio.tsx`, ruta índice de `App.tsx`. El contenido de las tarjetas es fijo y está en esa página.
- La cantidad de planes sale de lo que `PlanesProvider` ya cargó ([Guardar y deshacer](guardar-planes.md)); el inicio no llama al API.
- Pruebas: `src/pages/Inicio.test.tsx` (navegación, rol y planes guardados) y `tests/e2e/inicio.spec.ts` (del inicio a cada pantalla).
