# Propuesta · Fijar cifras de SO Móvil por chat con un LLM

- **Estado:** implementada y verificada el 2026-12-17; aprobada por el Líder del proyecto.
- **Tipo:** funcionalidad nueva (cambia el comportamiento observable).

## Qué cambia

El Planner escribe «pon 1.200 en marzo y 1.350 en abril para Antigripales». Un LLM extrae mercado, meses y cifras con una herramienta
tipada; el resultado entra por la ruta de propuestas de hoy (`FijarCeldas` → simulación → aprobación → pendiente hasta Guardar).
El LLM nunca escribe en el plan (RN-32). Se usa como respaldo cuando ninguna regla del enrutador coincide, y solo si hay llave configurada.

## Delta de `docs/que-hace/`

- Modifica `asistente.md`: agente «Cifras», respaldo del enrutador, qué datos salen al proveedor y qué pasa sin llave o si falla.

## Alternativas

- A. Una llamada con herramienta `fijar_cifras_mercado` (elegida): mínima, auditable, mercado como `enum` cerrado.
- B. Agente con bucle de herramientas: más superficie de prompt injection y costo; no lo exige este alcance.

## Decisiones

- ADR 0005: proveedor del LLM (cuenta propia del desarrollador, solo datos sintéticos mientras RN-41 siga abierta).
- Dependencia: SDK oficial `anthropic` (PyPI, Apache-2.0).
- E2E con un servidor falso local (`BE_LLM_BASE_URL`), para que sea repetible sin llave.

## Fuera de alcance

Instrucciones de varios pasos, otros PAN, voz, modo agente con bucle, liberar celdas por chat, frontend más allá de la etiqueta del agente.

## Riesgos

- El texto del Planner sale al proveedor: solo con datos sintéticos (el endpoint existe únicamente en `BACK_MOCK`).
- RN-40: auditoría `tq-ciber-audit-projectia` (prompt injection incluido) antes del PR.

## Ajuste posterior (mismo día)

El chat debe trabajar solo sobre los filtros que se ven: se agrega el mercado filtrado de SO Móvil a la solicitud (`mercado`), el servidor
valida país, línea, tipo de venta, año y mercado, y el modelo ya no escribe texto libre (ver ADR 0005). Delta de `que-hace/`:
`asistente.md`. Verificación contra el modelo real con 7 mensajes de prueba.
