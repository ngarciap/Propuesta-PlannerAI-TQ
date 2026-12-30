---
id: MOD-02
nombre: Real, forecast y competencia
estado: mock
ado: pendiente
---

# MOD-02 · Real, forecast y competencia

**Objetivo:** dar al Planner el contexto para cuestionar y definir sus cifras: reales de mercado y competencia, inventarios de clientes, versiones de forecast con sus características y las brechas del plan contra cada referencia.
**Fuera de alcance:** generar el forecast estadístico; lo entrega el pipeline de forecast (INT-02).
**Cómo se hace hoy:** el Planner cruza a mano los reales de «Mercados TQ» y el forecast en archivos propios. El plan se concilia contra el total línea de Oracle EPM (RN-14).
**Granularidad:** mes × país × marca o mercado × tipo venta, igual que MOD-01; la competencia incluye marcas que no son de TQ.
**Volumen:** el de MOD-01 más las marcas de la competencia (RN-15).
**Origen:** INT-01 (reales, competencia, inventarios) e INT-02 (forecast y sus características).
**Frecuencia:** mensual (RN-19).
**Seguridad de fila:** la misma de MOD-01.
**Jerarquías:** las de MOD-01. La versión de forecast tiene origen (estadístico, de agentes, externo) y fecha.

- **RN-19** 🟩 La fuente de mercado y competencia es «Mercados TQ», que combina Nielsen, IQVIA y datos propios de Tecnoquímicas, con periodicidad mensual.
- **RN-20** 🟩 Los agentes no consultan fuentes externas.
- **RN-21** 🟩 Se guardan varias versiones de forecast por variable, cada una con fecha, origen y sus características: modelo, ventana histórica, crecimientos, estacionalidad, tendencia, eventos incluidos o excluidos, intervalos de confianza y error histórico.

## Indicadores

### IND-08 Brecha contra referencia
- **Definición:** diferencia del plan frente a forecast, real o año anterior, en cualquier nivel de agregación.
- **Fórmula:** absoluta = plan − referencia; porcentual = (plan − referencia) ÷ referencia × 100; con referencia 0 → «—».
- **Tipo:** derivado · la absoluta es aditiva, la porcentual no.
- **Formato:** unidades sin decimales y porcentaje con un decimal.
- **CV-08-01** (muestra) Plan 1.100 y forecast 1.000 → brecha 100 y 10,0 %.

### IND-09 Cobertura histórica
- **Definición:** cobertura promedio y su rango en la ventana histórica; es la cobertura que se propone por defecto.
- **Fórmula:** Σ colocación real ÷ Σ evacuación real en la ventana (RN-16); rango = mínimo y máximo mensual.
- **Tipo:** derivado · no aditivo.
- **Formato:** índice con dos decimales.
- **CV-09-01** (muestra) Seis meses con colocación 110, 90, 100, 110, 90 y 100 y evacuación 100 cada uno → 1,00, rango 0,90 a 1,10.

### IND-10 Estacionalidad
- **Definición:** curva mensual normalizada de una variable, usada para repartir restricciones.
- **Fórmula:** peso del mes = valor del mes en los últimos 12 meses ÷ suma de esos 12 meses (RN-74).
- **Tipo:** derivado · no aditivo; los pesos suman 1.
- **Formato:** porcentaje con un decimal.
- **CV-10-01** (muestra) Últimos 12 meses que suman 1.200, con enero 120 y diciembre 240 → enero 10,0 % y diciembre 20,0 %.

### IND-11 Variación de participación del competidor
- **Definición:** cuánto gana o pierde participación cada competidor en la ventana.
- **Fórmula:** participación al cierre de la ventana − participación al inicio, en puntos porcentuales.
- **Tipo:** derivado · no aditivo.
- **Formato:** puntos con un decimal y signo.
- **CV-11-01** (muestra) Competidor X pasa de 12,0 % a 14,5 % → +2,5 pp.

### IND-12 Error del forecast
- **Definición:** qué tanto se equivocó el modelo en el backtest.
- **Regla externa:** el error de backtest que entrega el pipeline de forecast (INT-02); la aplicación lo muestra, no lo recalcula.
- **Tipo:** simple · no aditivo.
- **Formato:** porcentaje con un decimal.
- **CV-12-01** (muestra) Versión de forecast con error de backtest 8,3 % → se muestra 8,3 %.

### IND-13 Viabilidad de la participación
- **Definición:** semáforo de qué tan alcanzable luce una participación propuesta frente a la historia y la dinámica de los competidores.
- **Fórmula:** se compara la participación propuesta contra el máximo histórico de participación de la marca más el crecimiento de los competidores (RN-22).
- **Tipo:** derivado · no aditivo.
- **Umbrales:** los de RN-76.
- **CV-13-01** (muestra) Máximo histórico de la marca 18,0 % y competidores que ganaron 2,0 pp → techo 16,0 %; propuesta 15,5 % verde, 16,8 % amarillo y 17,5 % rojo.

- **RN-22** 🟩 La viabilidad se mide contra el máximo histórico de participación de la marca más el crecimiento de los competidores.
- **RN-76** 🟨 Propuesta, por validar con los Planners: techo = máximo histórico de participación de la marca − puntos que ganaron los competidores en la ventana (si perdieron, no se suma nada); verde hasta el techo, amarillo hasta 1 pp por encima, rojo más arriba. El Administrador cambia el margen en PAN-07.

### IND-20 Consistencia con la historia
- **Definición:** qué tanto se sale una cifra del plan del rango que ya se ha visto.
- **Fórmula:** distancia del valor a su rango de referencia, para el mercado y la evacuación. Ritmo de cada trimestre (IND-16): el promedio sin atípicos de IND-17, ± 3 pp. Crecimiento anual (IND-15): mínimo y máximo de los años cerrados; el del año en curso se muestra y no entra. Peso del mes en el año: mínimo y máximo de los años cerrados. Crecimiento contra escenarios: mínimo y máximo de los escenarios (RN-159). Con menos de dos años, o sin escenarios → sin datos.
- **Tipo:** derivado · no aditivo.
- **Formato:** porcentaje con un decimal.
- **Umbrales:** los de RN-154. Un componente toma el peor resultado de sus medidas.
- **Cómo leerlo:** por fuera del rango no es un error: es algo que no ha pasado y conviene justificar.
- **CV-20-01** (muestra) Crecimientos históricos 2 %, 3 %, 5 % y 4 % → rango 2 % a 5 %; el plan que crece 5 % es verde, 7 % amarillo y 9 % rojo.
- **CV-20-02** (muestra) Ritmos 1,00; 1,02; 0,98; 1,01 y 1,30 → promedio sin atípicos 1,0025; un plan de 1,03 es verde, 1,08 amarillo y 1,09 rojo.
- **CV-20-03** (muestra) Historia pareja (8,3 % cada mes) y marzo del plan 10 % por encima de los demás meses → marzo pesa 9,1 %, rojo; enero pesa 8,3 %, amarillo.

### IND-21 Veredicto de viabilidad
- **Definición:** conclusión sobre el plan de un mercado y una marca a partir de los cinco componentes.
- **Fórmula:** dos o más componentes en rojo → «Poco viable»; uno en rojo, o dos o más en amarillo → «Viable con reservas»; lo demás → «Viable». Un componente sin datos no cuenta y la conclusión lo dice; si ninguno tiene datos → sin veredicto.
- **Tipo:** derivado · no aditivo.
- **Formato:** texto con color verde, amarillo o rojo.
- **CV-21-01** (muestra) Un amarillo → «Viable»; dos amarillos → «Viable con reservas»; un rojo → «Viable con reservas»; dos rojos → «Poco viable».

## Lo que no hace

- No reentrena ni ajusta el forecast; solo lo explica y lo compara.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-19, RN-20 y RN-22 🟩; RN-76 abierta | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: RN-74 aplicada a IND-10; RN-76 propuesta; pasa a mock | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.4 | 2026-12-04 | CV-09-01 con la ventana de seis meses (RN-16) | MOCK iteración 1 | — | Líder del proyecto |
| 0.5 | 2026-12-30 | IND-20 e IND-21 para la viabilidad del plan (PAN-12) | Pedido del Planner | — | Líder del proyecto |
