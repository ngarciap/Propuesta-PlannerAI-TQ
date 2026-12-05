---
id: PAN-03
nombre: Dashboards dinámicos
tipo: tablero
ruta: /planeacion#dashboards
roles: [Planner, Consumidor]
modelo: MOD-02
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.API/modules/asistente, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-03 · Dashboards dinámicos

**Objetivo:** ver el contexto analítico de la marca (mercado, competencia, forecast, inventario) junto al plan, con los gráficos del catálogo o los que genera el asistente.
**Fuera de alcance:** editar cifras; se hace en PAN-01.
**Quién lo usa:** el Planner mientras planea; el Consumidor para consultar versiones aprobadas.

- **RN-59** 🟩 Catálogo base: evolución de mercado, participación por competidor, plan vs. forecast, puente de colocación, inventario y días de inventario.
- **RN-60** 🟩 El Planner fija un dashboard generado a su espacio de trabajo y lo reutiliza.
- **RN-61** 🟩 Desde cualquier gráfico se abre la cuadrícula de PAN-01 filtrada en el mismo contexto.
- **RN-62** 🟩 El Consumidor solo ve versiones aprobadas o congeladas.

## Lo que no hace

- No genera gráficos con números escritos por el asistente (RN-33, RN-35).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
