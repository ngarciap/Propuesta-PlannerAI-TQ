---
id: PAN-08
nombre: Auditoría de cambios
tipo: tablero
ruta: /auditoria
roles: [Administrador]
modelo: MOD-03
estado: mock
ado: pendiente
---

# PAN-08 · Auditoría de cambios

**Objetivo:** saber quién o qué agente cambió cada cifra, cuándo, con qué método y por qué.
**Fuera de alcance:** revertir cambios; se revierten desde PAN-02.
**Quién lo usa:** el Administrador, ante una duda sobre una cifra o en una revisión de control.

- **RN-73** 🟩 Muestra cada cambio con usuario o agente, celda, valor anterior y nuevo, método, justificación y fecha (RN-31), y para las propuestas la instrucción del Planner y la herramienta de origen.

## Lo que no hace

- No permite editar ni borrar registros de auditoría.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
