---
id: PAN-10
nombre: Herramientas del asistente
tipo: tablero
ruta: /herramientas
roles: [Planner]
modelo: MOD-03
codigo: [VisualizacionTemplate.API/modules/herramientas, VisualizacionTemplate.WEB/src/modules/herramientas]
estado: mock
ado: pendiente
---

# PAN-10 · Herramientas del asistente

**Objetivo:** que el Planner vea cuántas herramientas tipadas define el PRD para los agentes, cuáles ya están construidas y qué hace cada una.
**Fuera de alcance:** ejecutar o probar una herramienta desde la pantalla; editar el catálogo; construir las herramientas planeadas.
**Quién lo usa:** el Planner, cuando quiere saber qué puede pedirle al asistente.

- **RN-107** 🟩 El catálogo es el del PRD §10: 27 herramientas en seis familias (Navegación, Consulta, Análisis, Explicabilidad del forecast, Visualización y Propuesta) — porque el PRD es la fuente de lo que el asistente debe poder hacer.
- **RN-108** 🟩 Cada herramienta se marca «Disponible» si un agente del asistente la puede usar hoy y «Planeada» si solo está definida en el PRD — para no hacer creer que el asistente hace lo que aún no hace.
- **RN-152** 🟩 Una herramienta puede tener un detalle, con una animación de lo que hace y una explicación más larga, que aparece al señalar o enfocar su tarjeta; hoy lo tienen `navegar` y las disponibles de Análisis y Propuesta — para que el Planner entienda visualmente qué es cada una.
- **RN-153** 🟩 Cada familia es una pestaña con su cantidad de herramientas, en el orden del catálogo; al entrar se abre la primera — para ver un grupo a la vez.

## Catálogo

**Qué ve:** el total de herramientas con cuántas están disponibles y cuántas planeadas; debajo, una pestaña por familia y, en ella, una tarjeta por herramienta con su nombre, su estado y una descripción breve. Al señalar una herramienta con detalle, la tarjeta crece y muestra su animación y su explicación.
**Captura:** `herramientas-catalogo`

**Insumo:** el catálogo fijo del servicio, sin datos de la base.
- **CA-10-01** Entra a la pantalla → se lee «27 herramientas: 13 disponibles y 14 planeadas» y en la pestaña Propuesta `fijar_celdas` aparece como disponible con su descripción.
- **CA-10-02** Pone el ratón sobre una herramienta con detalle, o llega a ella con el teclado → la tarjeta crece con la animación y la explicación; al salir se cierra. Con «reducir movimiento» activo, la imagen queda fija.
- **CA-10-03** Elige una pestaña con un clic o con las flechas del teclado → ve solo las herramientas de ese grupo; el resumen sigue contando todas.

## Lo que no hace

- No ejecuta herramientas ni muestra su uso.
- No distingue qué herramienta usa cada agente.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-21 | Versión inicial desde el PRD §10 | Pedido del usuario | — | Líder del proyecto |
| 0.2 | 2026-12-28 | RN-108: «Disponible» es la que un agente puede usar; CA-10-01 pasa a 10 disponibles | Pedido del Planner | — | Líder del proyecto |
| 0.3 | 2026-12-28 | Entra `navegar`: RN-107 pasa a 25 herramientas y seis familias; CA-10-01 a 11 disponibles | Pedido del Planner | — | Líder del proyecto |
| 0.4 | 2026-12-29 | Detalle con animación y explicación al señalar una herramienta, empezando por `navegar`: RN-152 y CA-10-02 | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-29 | RN-152 y CA-10-02: también tienen detalle las disponibles de Análisis y Propuesta | Pedido del Planner | — | Líder del proyecto |
| 0.6 | 2026-12-29 | Una pestaña por familia: RN-153 y CA-10-03; CA-10-01 indica la pestaña | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-31 | Entra `distribuir_total`: RN-107 pasa a 26 herramientas y CA-10-01 a 12 disponibles | Pedido del Planner | — | Líder del proyecto |
| 0.8 | 2026-12-31 | Entra `ajustar_gradual`: RN-107 pasa a 27 herramientas y CA-10-01 a 13 disponibles | Pedido del Planner | — | Líder del proyecto |
