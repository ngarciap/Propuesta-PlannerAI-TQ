---
id: PAN-07
nombre: Administración
tipo: configuracion
ruta: /administracion
roles: [Administrador]
modelo: MOD-03
estado: mock
ado: pendiente
---

# PAN-07 · Administración

**Objetivo:** mantener los métodos de distribución, las ventanas históricas, el rango de días de inventario y el calendario de apertura y cierre de periodos.
**Fuera de alcance:** editar maestras de país, marca, mercado y tipo venta; llegan del DWH (INT-01).
**Quién lo usa:** el Administrador funcional, al iniciar cada ciclo de planeación.

- **RN-71** 🟩 El Administrador abre y cierra periodos por país (RN-29); cerrar un periodo expira las propuestas pendientes (RN-28).
- **RN-72** 🟩 El Administrador configura la ventana histórica de cobertura y estacionalidad (RN-16 y RN-74), el rango de días de inventario de la alerta (RN-17) y el margen de la viabilidad (RN-76).

## Lo que no hace

- No asigna roles; se asignan en el Componente de Seguridad.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: Margen de la viabilidad | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
