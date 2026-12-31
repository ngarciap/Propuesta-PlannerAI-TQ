# ADR 0001 · El motor de cálculo vive en Python desde la fase MOCK

- **Estado:** aceptada; [ADR 0010](0010-datos-de-mercados-en-sql-server.md) reemplaza la lectura del Parquet
- **Fecha:** 2026-12-04
- **Aprobó:** Líder del proyecto

## Contexto

La plantilla de Visualización TQ calcula en el navegador durante la fase MOCK y mueve los cálculos al backend en DESA
(`AGENTS.md`, Escenario 2). Esa regla está pensada para tableros que agregan. En Propuesta-PlannerAI-TQ el cálculo es el producto: el
modelo de cuatro variables, las restricciones a año, trimestre o resto de año, las marcas foco y la simulación de propuestas
(MOD-01, PAN-01, PAN-02). El PRD fija el motor en Python vectorizado (§7.1) y pide resolver el estado del motor como primer
experimento técnico (§0.7).

## Opciones

1. **Motor en TypeScript durante el MOCK**, como manda la plantilla. Se reescribe completo en Python en DESA; restricciones, reparto y
   marcas foco quedarían escritos dos veces y solo los `CV` garantizarían que den lo mismo.
2. **Motor en Python desde el MOCK**, sin estado: el navegador conserva el registro de operaciones del Planner y cada petición lo
   reconstruye sobre la base plana sintética. Se escribe una vez y se mide el tiempo de recálculo desde ya.

## Decisión

Opción 2. Los módulos `planeacion` y `asistente` del API exponen `calcular`, `simular`, `tablero` y `mensaje`; el frontend solo pinta.
Solo responden en `BACK_MOCK` (leen el Parquet de `scripts/datos_demo.py`) y exigen el rol Planner.

## Consecuencias

- Excepción declarada a la regla de la plantilla: en este proyecto el MOCK no calcula en el navegador.
- El registro de operaciones se pierde al recargar la página hasta que existan versiones en SQL Server (DESA).
- Sin estado en el servidor, cada petición reconstruye el plan desde las operaciones: con los datos sintéticos tarda de 9 a 25 ms. La
  decisión sobre estado en memoria con afinidad por sesión (PRD §7.2) queda para cuando se mida con el volumen real (RN-15).
- El asistente responde con guiones fijos (decisión del negocio para el MOCK, RN-41 abierta): interpreta el mensaje con expresiones
  regulares y solo arma propuestas que el Planner aprueba.
