---
id: PAN-06
nombre: Eventos comerciales
tipo: proceso
ruta: /eventos
roles: [Planner]
modelo: MOD-01
estado: mock
ado: pendiente
---

# PAN-06 · Eventos comerciales

**Objetivo:** registrar los llenados de piscina y otros eventos comerciales separados de la tendencia, para que su efecto en la colocación y el inventario quede explícito.
**Fuera de alcance:** estimar el efecto del evento en la cobertura; lo decide el Planner.
**Quién lo usa:** el Planner, cuando planea un evento.

- **RN-68** 🟩 Un evento lleva tipo, nombre, fecha, alcance (país, marca, tipo venta) y monto.
- **RN-69** 🟩 Los eventos se conservan con las coberturas y los inventarios reales como dataset para el futuro modelo inventario–cobertura.
- **RN-70** 🟩 El monto del llenado de piscina se suma a la colocación y al inventario del mes, y se refleja en la cobertura (CV-05-02).

## Lo que no hace

- No cambia el forecast.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-70 🟩 | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
