---
id: MOD-01
nombre: Plan de ventas
estado: mock
ado: pendiente
---

# MOD-01 · Plan de ventas

**Objetivo:** construir el presupuesto de ventas por mercados con el modelo de cuatro variables (mercado, participación, evacuación y colocación) y entregarlo mensualizado al grano base, listo para concretarse en Oracle EPM.
**Fuera de alcance:** planeación a nivel SKU; un modelo estadístico formal entre inventario y cobertura (solo se guardan los datos para construirlo después).
**Cómo se hace hoy:** la cifra final se registra en Oracle EPM; el análisis y la definición de cifras ocurren en archivos dispersos por fuera de la herramienta. El reporte de referencia es el total línea de Oracle EPM (RN-14); en el demo se simula.
**Granularidad:** mes × país × mercado × tipo venta para el mercado; mes × país × marca × tipo venta para participación, evacuación, cobertura, colocación e inventario. Año, trimestre, resto de año, línea y total país son vistas derivadas.
**Volumen:** unas 800 combinaciones país × marca, por tipo venta y 12 meses por año; hasta 7 Planners concurrentes (RN-15).
**Origen:** INT-01 (reales, inventarios y maestras); el plan lo escriben el Planner (PAN-01, PAN-06) y las propuestas aprobadas (PAN-02).
**Frecuencia:** el plan cambia en línea durante el ciclo de planeación; los reales llegan cada mes por INT-01.
**Seguridad de fila:** por país, línea y marca según el rol del usuario; los agentes heredan los permisos del Planner (RN-30).
**Jerarquías:**
- Producto: línea → mercado → marca. Una marca pertenece a un único mercado; un mercado contiene una o varias marcas.
- Geografía: país.
- Tiempo: año → trimestre → mes; resto de año = meses abiertos del año.
- Cliente: tipo venta.

## Reglas del modelo

- **RN-01** 🟩 Evacuación = mercado × participación. En cada celda dos de las tres son entrada y la tercera se deriva según el modo de cálculo — porque las tres no pueden fijarse a la vez sin contradicción.
- **RN-02** 🟩 Modo por defecto: mercado y participación son entrada y la evacuación se calcula. Modo alterno: mercado y evacuación son entrada y la participación se despeja. El modo se cambia por celda, por grupo de celdas o por escenario.
- **RN-03** 🟩 Colocación = evacuación × índice de cobertura del mes.
- **RN-04** 🟩 Índice de cobertura = colocación ÷ evacuación (1,10 = se coloca 10 % más de lo que se evacúa).
- **RN-05** 🟩 Participación y cobertura no son aditivas: en cada nivel se recalculan como Σ evacuación ÷ Σ mercado y Σ colocación ÷ Σ evacuación, nunca como promedio de los meses o las marcas.
- **RN-06** 🟩 Ante cualquier cambio se recalculan en cascada todas las variables dependientes.
- **RN-07** 🟩 Cada celda está fijada por el Planner o calculada por el motor.
- **RN-08** 🟩 Una cifra a total año, trimestre o resto de año es una restricción que el motor reparte a meses; el residual va solo a los meses no fijados.
- **RN-09** 🟩 En resto de año los meses cerrados quedan con el real y bloqueados; lo definido se reparte entre los meses abiertos.
- **RN-10** 🟩 Métodos de distribución en el tiempo: estacionalidad histórica, forma del forecast, partes iguales y curva personalizada. Cada variable puede tener su propia curva.
- **RN-11** 🟩 Marcas foco: el Planner fija N marcas y el total línea; las demás se recalculan con el residual por peso histórico, proporción del forecast o método personalizado. El sistema sugiere el método y el Planner decide.
- **RN-12** 🟩 Restricciones contradictorias (marcas foco que superan el total línea, participaciones TQ de un mercado que suman más de 100 %) se reportan antes de aplicar y no se aplican.
- **RN-13** 🟩 Si el Planner fija una participación agregada, el motor la distribuye de modo que la ponderación cuadre con la curva del mercado.
- **RN-14** 🟩 El plan se concilia contra el total línea de Oracle EPM; en el demo los datos de Oracle EPM se simulan con datos sintéticos.
- **RN-78** 🟨 Supuesto: la cifra del total línea de Oracle EPM es la colocación, con tolerancia de 0,01 %.
- **RN-15** 🟩 Hasta 7 Planners concurrentes y unas 800 combinaciones país × marca.
- **RN-16** 🟩 La ventana histórica de la cobertura es de seis meses.
- **RN-74** 🟩 La estacionalidad se calcula con los últimos 12 meses.

## Indicadores

### IND-01 Mercado
- **Definición:** tamaño del mercado al que pertenece la marca.
- **Fórmula:** entrada del Planner o restricción repartida; real desde INT-01.
- **Tipo:** simple · aditivo.
- **Comparación:** forecast, real y año anterior (IND-08).
- **Formato:** unidades de la fuente, sin decimales.
- **Cómo leerlo:** se guarda una vez por mercado; todas las marcas del mercado lo comparten.
- **CV-01-01** (muestra) Línea con el mercado M1 en 400 y M2 en 600 en enero → mercado del total línea 1.000.

### IND-02 Participación
- **Definición:** porcentaje del mercado al que aspira la marca.
- **Fórmula:** entrada en modo por defecto; evacuación ÷ mercado en modo alterno o en cualquier nivel agregado; con mercado 0 → «—».
- **Tipo:** derivado · no aditivo (RN-05).
- **Formato:** porcentaje con un decimal.
- **Cómo leerlo:** la participación del trimestre pesa cada mes por su mercado.
- **CV-02-01** (muestra) Enero mercado 1.000 y participación 10 %, febrero mercado 3.000 y participación 20 % → acumulado 700 ÷ 4.000 = 17,5 %, no el promedio 15,0 %.
- **CV-02-02** (muestra) Modo alterno, mercado 2.000 y evacuación fijada 300 → participación 15,0 %.

### IND-03 Evacuación
- **Definición:** sell-out de la marca.
- **Fórmula:** mercado × participación en modo por defecto; entrada en modo alterno.
- **Tipo:** derivado · aditivo.
- **Formato:** unidades de la fuente, sin decimales.
- **CV-03-01** (muestra) Mercado 1.000 y participación 12,5 % → 125.

### IND-04 Índice de cobertura
- **Definición:** relación entre lo que TQ coloca al cliente y lo que el cliente evacúa.
- **Fórmula:** por defecto, IND-09 de la ventana histórica; el Planner la ajusta por mes. En niveles agregados, Σ colocación ÷ Σ evacuación.
- **Tipo:** derivado · no aditivo (RN-05).
- **Formato:** índice con dos decimales.
- **CV-04-01** (muestra) Enero evacuación 100 y colocación 120, febrero 300 y 300 → acumulado 420 ÷ 400 = 1,05, no el promedio 1,10.

### IND-05 Colocación
- **Definición:** sell-in, la venta de TQ al cliente.
- **Fórmula:** evacuación × cobertura (RN-03) + monto de los llenados de piscina del mes (RN-70).
- **Tipo:** derivado · aditivo.
- **Formato:** unidades de la fuente, sin decimales.
- **CV-05-01** (muestra) Evacuación 125 y cobertura 1,10 → 137,5.
- **CV-05-03** (conciliación) Colocación del total línea de la versión congelada contra el total línea de Oracle EPM del mismo año, país y escenario (simulado en el demo) → diferencia ≤ 0,01 %.
- **CV-05-02** (muestra) Evacuación 100, cobertura 1,10 y llenado de piscina de 50 en el mes → colocación 160, cobertura mostrada 1,60 e inventario final 60 por encima del que habría sin el evento.

### IND-06 Inventario proyectado en cliente
- **Definición:** inventario del cliente al cierre del mes.
- **Fórmula:** inventario inicial + colocación − evacuación; el inicial del primer mes abierto es el real de INT-01, el de los siguientes es el final del mes anterior.
- **Tipo:** derivado · no aditivo: es la foto del cierre del mes y nunca se suma; en un trimestre o año se muestra el del último mes.
- **Formato:** unidades, sin decimales.
- **CV-06-01** (muestra) Inicial 200, colocación 150 y evacuación 120 → 230; el mes siguiente arranca en 230.

### IND-07 Días de inventario
- **Definición:** cuántos días de evacuación cubre el inventario proyectado.
- **Fórmula:** IND-06 ÷ (evacuación del mes ÷ 30); con evacuación 0 → «—».
- **Tipo:** derivado · no aditivo.
- **Formato:** días con un decimal.
- **Umbrales:** fuera del rango histórico configurado → alerta (RN-17).
- **CV-07-01** (muestra) Inventario 230 y evacuación 120 → 57,5 días.

- **RN-17** 🟩 Se alerta cuando los días de inventario proyectados salen del rango histórico configurado.
- **RN-18** 🟨 Supuesto: un mes se cuenta como 30 días para los días de inventario.
- **RN-75** 🟩 En trimestre y año se muestra la foto del último mes: el total año es diciembre y el primer trimestre es marzo.
- **RN-77** ❓ En el total línea y el total país, ¿qué inventario se muestra si no se suman las marcas?

## Lo que no hace

- No planea por SKU ni por cliente individual.
- No modela la relación inventario–cobertura; guarda coberturas, eventos e inventarios reales para construirla después.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-04, RN-14, RN-15, RN-16 y RN-17 (inventario como foto) 🟩; RN-74 y RN-75 abiertas | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: RN-14, RN-74 y RN-75 🟩; RN-78 supuesto; RN-77 abierta; pasa a mock | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.4 | 2026-12-04 | CV-01-01 sobre el total línea: el tipo venta es parte del contexto y no se agrega | MOCK iteración 1 | — | Líder del proyecto |
