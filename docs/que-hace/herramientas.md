# Herramientas del asistente (`/herramientas`)

## Qué hace hoy

- Solo el rol Planner ve la opción «Catálogo Herramientas», en el grupo Configuración del menú, y puede abrir la pantalla; el endpoint también exige ese rol.
- Muestra el total de herramientas del PRD §10, cuántas están disponibles y cuántas planeadas.
- Debajo, una pestaña por familia con su cantidad de herramientas; al entrar o recargar se abre la primera, Navegación. Se cambia con un clic o con las flechas izquierda y derecha, y en pantallas angostas la fila se desplaza hacia los lados.
- Cada pestaña muestra solo las tarjetas de su familia, con nombre, estado y una descripción breve.
- «Disponible» es una herramienta que un agente del asistente puede usar hoy; «Planeada» solo está definida en el PRD.
- Al señalar, enfocar con el teclado o tocar una tarjeta con detalle, el recuadro crece tras una espera corta (0,2 s) con una animación en bucle y una explicación más larga; al salir se cierra. Si el equipo pide reducir el movimiento, la imagen queda fija. Tienen detalle `navegar`, las tres disponibles de Análisis y las siete disponibles de Propuesta.
- El detalle de `evaluar_viabilidad` explica la evaluación del plan completo ([Viabilidad](viabilidad.md)).
- Si el catálogo no carga, muestra el mensaje de error.

## Cómo funciona

- Backend: `GET /api/Herramientas/catalogo` en `modules/herramientas/`; el catálogo es una lista fija en `service.py`, sin base de datos. El estado sale de las herramientas que tienen los agentes (`modules/asistente/herramientas.py`) y de `navegar`, la del Orquestador.
- Frontend: `src/modules/herramientas/pages/HerramientasPage.tsx`, ruta `herramientas` en `App.tsx` y entrada en `menuItems.tsx`.
- Detalle: `DETALLES`, en `detalles.ts`, asocia el nombre de la herramienta con su explicación y su animación, un SVG en `animaciones/`. Las animaciones comparten los pasos `paso-N` (entra) y `sale-N` (sale) de `index.css`; `--desde` y `--opacidad` definen de dónde parte cada elemento.
- Pruebas: `tests/modules/herramientas/`, `HerramientasPage.test.tsx` y `tests/e2e/herramientas.spec.ts`.

## Dudas

- Los agentes usan además `copiar_forecast` y `pedir_dato`, que no están en el PRD §10 y no salen en el catálogo; la copia se menciona en `fijar_celdas`.
- `ajustar_cobertura` y `aplicar_curva` figuran como planeadas. La cobertura ya se puede fijar con `fijar_celdas`, sin su justificación.
