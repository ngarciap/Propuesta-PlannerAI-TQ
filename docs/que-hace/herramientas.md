# Herramientas del asistente (`/herramientas`)

## Qué hace hoy

- Solo el rol Planner ve la opción «Catálogo Herramientas», en el grupo Configuración del menú, y puede abrir la pantalla; el endpoint también exige ese rol.
- Muestra el total de herramientas del PRD §10, cuántas están disponibles y cuántas planeadas.
- Debajo, una tarjeta por herramienta agrupada por familia, con su nombre, su estado y una descripción breve.
- «Disponible» es una herramienta que existe como operación del motor de planeación; «Planeada» solo está definida en el PRD.
- Si el catálogo no carga, muestra el mensaje de error.

## Cómo funciona

- Backend: `GET /api/Herramientas/catalogo` en `modules/herramientas/`; el catálogo es una lista fija en `service.py`, sin base de datos.
- Frontend: `src/modules/herramientas/pages/HerramientasPage.tsx`, ruta `herramientas` en `App.tsx` y entrada en `menuItems.tsx`.
- Pruebas: `tests/modules/herramientas/`, `HerramientasPage.test.tsx` y `tests/e2e/herramientas.spec.ts`.

## Dudas

- «Disponible» se decidió leyendo `modules/planeacion/schemas.py`: `fijar_celdas`, `fijar_restriccion`, `redistribuir_marcas`, `cambiar_modo` (el PRD lo llama `cambiar_modo_calculo`) y `registrar_evento`. No verifiqué si el asistente por LLM las invoca todas: hoy solo usa `fijar_cifras_mercado`.
- El catálogo se mantiene a mano: si se construye una herramienta, hay que cambiar su estado en `service.py`.
