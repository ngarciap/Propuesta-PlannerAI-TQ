---
id: MOD-03
nombre: Gobierno del plan
estado: mock
ado: pendiente
---

# MOD-03 · Gobierno del plan

**Objetivo:** controlar versiones, escenarios, propuestas de los agentes, auditoría y el calendario de planeación, para que cada cifra tenga quién, qué, cuándo y por qué.
**Fuera de alcance:** flujos de aprobación del plan (RN-23).
**Cómo se hace hoy:** las versiones viven en Oracle EPM; los cambios previos a EPM no quedan trazados.
**Granularidad:** una fila por versión, por propuesta y sus operaciones, y por cambio de celda auditado.
**Volumen:** hasta 7 Planners concurrentes sobre unas 800 combinaciones país × marca (RN-15).
**Origen:** la propia aplicación.
**Frecuencia:** en línea.
**Seguridad de fila:** la misma de MOD-01; la auditoría completa solo la ve el Administrador.
**Jerarquías:** versión → escenario (base, optimista, pesimista u otros).

- **RN-23** 🟩 No hay flujo de aprobación: el Planner es el responsable del presupuesto.
- **RN-24** 🟩 Una versión pasa por borrador → congelada; solo el Administrador la congela al cerrar el escenario y queda como oficial la última cifra de los Planners; la congelada es la única fuente para exportar a Oracle EPM y al DWH y ya no se edita.
- **RN-25** 🟩 Estados de una propuesta: borrador, simulada, inválida, pendiente de revisión, ajustada, aprobada, rechazada, obsoleta, aplicada y revertida. Solo una acción explícita del Planner la lleva a aplicada.
- **RN-26** 🟩 Cada propuesta guarda la versión base sobre la que se simuló; si al aprobar la versión cambió, pasa a obsoleta y se vuelve a simular.
- **RN-27** 🟩 Aplicar una propuesta escribe todas las celdas aprobadas o ninguna.
- **RN-28** 🟩 Las propuestas pendientes expiran al cierre del periodo de planeación.
- **RN-29** 🟩 El calendario abre y cierra periodos por país; un mes cerrado queda con el real y bloqueado.

## Indicadores

Este modelo no tiene indicadores; sus reglas se verifican con los `CA` de PAN-02, PAN-05 y PAN-08.

## Lo que no hace

- No aprueba presupuestos en Oracle EPM; solo le entrega la versión congelada.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-23 🟩 | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: RN-23 aplicada a RN-24; pasa a mock | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
