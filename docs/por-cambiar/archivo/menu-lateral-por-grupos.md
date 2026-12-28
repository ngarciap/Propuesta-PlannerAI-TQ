# Propuesta · Menú lateral por grupos

- **Estado:** implementada el 2026-12-28; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable.

## Qué cambia

El menú pasa de siete opciones sueltas a Inicio, **Planeación** (Tabla, SOMóvil, Gráfica), **Informes** (Análisis Corto
Plazo, Análisis Largo Plazo, Gráficas 4 en 1, Gráficas 4 en 1 Rx, Visuales Presidencia) y **Configuración**
(Catálogo Herramientas, Configuración meses, Patrón de Diapositivas, HealthCheck). Los informes (`/informes/…`) y Patrón de Diapositivas
(`/patron-diapositivas`, solo Administrador) abren una pantalla «Próximamente»; esas seis opciones se agregaron a pedido del usuario
después de aprobar la propuesta.

Los grupos empiezan abiertos y se pueden plegar. Con el menú colapsado, un clic en un grupo abre el menú con ese grupo desplegado. El
encabezado muestra el grupo: «Planeación > Tabla». Los roles y las rutas existentes no cambian: el Planner ve el grupo Configuración,
solo con Catálogo Herramientas.

## Delta de `docs/que-hace/`

- Añade `informes.md` y `patron-de-diapositivas.md`.
- Modifica `menu-lateral.md`, `configuracion.md`, `herramientas.md`, `so-movil.md`, `espacio-de-planeacion.md` y `grafica.md`.

En la especificación cambia CA-07-05 (PAN-07).

## Alternativas

- **Todos los grupos abiertos al entrar (elegida):** cada pantalla queda a un clic; con menos de 800 px de alto, el menú se desplaza.
- **Abrir solo el grupo de la pantalla actual:** menú más corto, pero un clic más para cambiar de grupo.

## Pruebas

- `MainLayout.test.tsx`: opciones por rol, plegar y desplegar, clic en un grupo con el menú colapsado e Informes.
- `tests/e2e/inicio.spec.ts`: cada informe y Patrón de Diapositivas desde el menú.
- Pruebas existentes: solo cambian los `data-testid` del menú, que salen del título de la opción, y los títulos del encabezado.

## Fuera de alcance

Contenido de Informes, tarjetas del Inicio, permisos, digitar estimados en Configuración meses y el API.
