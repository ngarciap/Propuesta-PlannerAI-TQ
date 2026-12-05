---
id: PAN-05
nombre: Versiones y escenarios
tipo: configuracion
ruta: /versiones
roles: [Planner, Administrador]
modelo: MOD-03
estado: mock
ado: pendiente
---

# PAN-05 · Versiones y escenarios

**Objetivo:** crear, copiar y comparar versiones de plan y escenarios, y congelar la aprobada para exportarla a Oracle EPM y al DWH.
**Fuera de alcance:** flujo de aprobación multinivel (RN-23).
**Quién lo usa:** el Planner al abrir escenarios; el Administrador al congelar y exportar.

- **RN-65** 🟩 Un escenario nuevo nace como copia de una versión existente.
- **RN-66** 🟩 Solo el Administrador congela una versión al cerrar el escenario; queda como oficial la última cifra de los Planners y se disparan INT-03 e INT-04 (RN-24).
- **RN-67** 🟩 Una versión congelada no se edita; para cambiarla se copia.

## Lo que no hace

- No borra versiones congeladas.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: RN-66 con el cierre del escenario | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
