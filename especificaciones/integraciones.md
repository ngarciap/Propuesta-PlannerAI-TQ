# Integraciones

### INT-01 Ingesta desde el DWH
- **Tipo:** pendiente.
- **Qué hace:** trae de «Mercados TQ» (Nielsen, IQVIA y datos propios de Tecnoquímicas) reales de mercado y competencia, y del DWH evacuación, colocación, inventarios de clientes y maestras (país, marca, mercado, tipo venta).
- **Cuándo:** mensual (RN-19).
- **Si falla:** la aplicación sigue con el último cargue y muestra su fecha.

### INT-02 Forecast desde el pipeline de pronóstico
- **Tipo:** pendiente.
- **Qué hace:** carga versiones de forecast por variable con sus características y la descomposición por factor.
- **Cuándo:** por definir.
- **Si falla:** el Planner trabaja con la última versión de forecast disponible.

### INT-03 Exportación a Oracle EPM
- **Tipo:** pendiente.
- **Qué hace:** entrega la versión congelada a los niveles superiores que exige Oracle EPM, mientras siga vigente. Su total línea es la referencia de conciliación (RN-14); en el demo se simula.
- **Cuándo:** al congelar una versión.
- **Si falla:** la versión queda congelada y marcada como «Sin exportar»; se reintenta desde PAN-05.

### INT-04 Publicación al DWH
- **Tipo:** pendiente.
- **Qué hace:** publica las versiones congeladas para los informes corporativos.
- **Cuándo:** al congelar una versión.
- **Si falla:** igual que INT-03.

### INT-05 Servicio de lenguaje y voz
- **Tipo:** pendiente.
- **Qué hace:** interpreta la conversación del Planner, transcribe la voz y elige las herramientas tipadas que se ejecutan en el backend.
- **Cuándo:** en línea, durante la conversación.
- **Si falla:** el Planner sigue trabajando en la cuadrícula; el asistente avisa que no está disponible.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-19 en INT-01 | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: RN-14 en INT-03 | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
