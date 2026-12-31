---
id: MOD-01
nombre: Plan de ventas
estado: mock
ado: pendiente
---

# MOD-01 · Plan de ventas

**Objetivo:** construir el presupuesto de ventas por mercados con el modelo de cuatro variables (mercado, participación, evacuación y colocación) y entregarlo mensualizado al grano base, listo para concretarse en Oracle EPM.
**Fuera de alcance:** planeación a nivel SKU; un modelo estadístico formal entre inventario y cobertura (solo se guardan los datos para construirlo después).
**Cómo se hace hoy:** la cifra final se registra en Oracle EPM; el análisis y la definición de cifras ocurren en archivos dispersos por fuera de la herramienta. El reporte de referencia es el total línea de Oracle EPM (RN-14); en el demo se simula. El mercado se proyecta hoy en el informe «SO MOVIL» del libro de presupuesto de mercados: años en columnas (cinco históricos, PPTO, cuatro revisiones con su aproximación, real, PPTO de los dos años siguientes, Nueva Proyección y Pronóstico) y, en filas, meses, trimestres, acumulados de 6 y 9 meses, total año y año móvil, con los ritmos trimestrales históricos debajo (PAN-09).
**Granularidad:** mes × país × línea × mercado × tipo venta para el mercado; mes × país × línea × mercado × marca × tipo venta para participación, evacuación, cobertura, colocación e inventario. Año, trimestre, resto de año, línea y total país son vistas derivadas.
**Volumen:** unas 800 combinaciones país × marca, por tipo venta y 12 meses por año; hasta 7 Planners concurrentes (RN-15).
**Origen:** INT-01 (reales, inventarios y maestras); el plan lo escriben el Planner (PAN-01, PAN-06) y las propuestas aprobadas (PAN-02).
**Frecuencia:** el plan cambia en línea durante el ciclo de planeación; los reales llegan cada mes por INT-01.
**Seguridad de fila:** por país, línea y marca según el rol del usuario; los agentes heredan los permisos del Planner (RN-30).
**Jerarquías:**
- Producto: no hay jerarquía. Línea, mercado y marca son columnas independientes: una marca puede estar en varios mercados y un mercado en varias líneas (RN-165, RN-166).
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
- **RN-165** 🟩 Una marca que está en varios mercados se planea por separado en cada uno: cifras, modo de cálculo, marcas foco, eventos, cobertura, inventario y techo de participación. Donde se ven juntas, su nombre lleva el mercado: «Marca A (Antigripales)». Los totales suman todas sus partes.
- **RN-166** 🟩 Un mercado que está en varias líneas se suma al ver «(Todas)». Se planea y se evalúa por línea: mientras no se elija una, se ve la suma, no se edita y la pantalla pide la línea — porque el plan se guarda por línea.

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

### IND-14 Cumplimiento
- **Definición:** qué proporción del presupuesto o de la revisión alcanzó el real.
- **Fórmula:** cifra ÷ referencia (el real o una revisión contra el PPTO, el real contra la revisión vigente), sumando solo los meses en que la cifra existe; sin cifra o con referencia 0 → vacío.
- **Tipo:** derivado · no aditivo: en trimestres y totales se divide la suma de la cifra entre la suma de la referencia en esos meses.
- **Formato:** porcentaje con un decimal.
- **Cómo leerlo:** 100 % es cumplir exacto; arriba de 100 % el mercado superó lo presupuestado.
- **CV-14-01** (muestra) Real del primer trimestre 1.050 y PPTO 1.000 → 105,0 %.
- **CV-14-02** (muestra) Cuarto trimestre con real solo en octubre, 110, y PPTO de 100 cada mes → 110,0 %, no 36,7 %.

### IND-15 Variación
- **Definición:** crecimiento de una cifra frente a la misma cifra del período de comparación.
- **Fórmula:** actual ÷ comparación − 1, sumando solo los meses en que el actual existe y solo si ambas sumas son mayores que 0; si no, vacío. La columna con la que se compara cada una está en RN-87.
- **Tipo:** derivado · no aditivo: en trimestres y totales se usa la suma de cada lado.
- **Formato:** porcentaje con un decimal y el signo «∆».
- **CV-15-01** (muestra) Total año 1.100 contra 1.000 el año anterior → 10,0 % ∆.
- **CV-15-02** (muestra) Total año 1.100 contra 0 el año anterior → vacío.

### IND-16 Ritmo trimestral
- **Definición:** cuánto pesa un trimestre frente al trimestre inmediatamente anterior.
- **Fórmula:** T1 ÷ T4 de la columna con la que se compara; T2 ÷ T1; T3 ÷ T2; T4 ÷ T3. Con denominador 0 o un trimestre incompleto → vacío.
- **Tipo:** derivado · no aditivo.
- **Formato:** índice con dos decimales.
- **Cómo leerlo:** 1,05 = el trimestre vende 5 % más que el anterior.
- **CV-16-01** (muestra) T4 del año anterior 1.000 y T1 900 → 0,90.

### IND-17 Ritmo promedio sin atípicos
- **Definición:** ritmo típico de cada trimestre en los cinco años históricos, sin los años atípicos.
- **Fórmula:** se toman los ritmos IND-16 del trimestre en los cinco años; los que caen fuera de promedio ± una desviación estándar muestral se descartan, con los límites incluidos; el resultado es el promedio de los que quedan. Un ritmo vacío no entra; con menos de dos ritmos → vacío.
- **Tipo:** derivado · no aditivo.
- **Formato:** índice con dos decimales; se muestran también el límite superior y el inferior.
- **Cómo leerlo:** es la referencia para juzgar si el ritmo de la Nueva Proyección es razonable.
- **CV-17-01** (muestra) Ritmos 1,00; 1,02; 0,98; 1,01 y 1,30 → promedio 1,062, desviación 0,134, límites 0,928 y 1,196; se descarta 1,30 → 1,0025.

### IND-18 Venta normalizada
- **Definición:** la venta de TQ al cliente sin los picos de un mes, como participación del mercado.
- **Fórmula:** promedio de la colocación (IND-05) del mes y los dos anteriores ÷ mercado del mes. En los meses abiertos del año en curso usa el forecast de colocación; en el año siguiente, la del plan.
- **Tipo:** derivado · no aditivo: en el año, Σ venta normalizada ÷ Σ mercado.
- **Formato:** porcentaje con un decimal.
- **Cómo leerlo:** por encima de la participación, TQ coloca más de lo que el cliente evacúa.
- **CV-18-01** (muestra) Colocación 167, 168 y 169 en agosto, septiembre y octubre, y mercado de octubre 1.690 → 168 ÷ 1.690 = 9,9 %.

### IND-19 Tendencias del mercado
- **Definición:** hacia dónde va el mercado si sigue el ritmo reciente (corto plazo) o el de los últimos años (largo plazo).
- **Fórmula:** recta de mínimos cuadrados de los últimos 13 meses reales (corto plazo) y de los últimos 36 (largo plazo), prolongada hasta diciembre del año siguiente. En las columnas de año, la recta de los promedios anuales visibles. Con menos de dos reales → vacío.
- **Tipo:** derivado · no aditivo.
- **Formato:** el del mercado.
- **Cómo leerlo:** barras del escenario por encima de las dos rectas piden un crecimiento mayor que el de la historia.
- **CV-19-01** (muestra) Últimos 13 reales de 200 a 260, subiendo 5 por mes → el mes siguiente la tendencia de corto plazo vale 265.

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
| 0.5 | 2026-12-04 | IND-14 a IND-17 y estructura del informe «SO MOVIL» en Cómo se hace hoy | Viabilidad de PAN-09 | — | Líder del proyecto |
| 0.6 | 2026-12-28 | IND-18 e IND-19 para la gráfica de PAN-11 | Pedido del Planner | — | Líder del proyecto |
| 0.7 | 2026-12-31 | Sin jerarquía de producto: RN-165 y RN-166 | Decisión del negocio (ADR 0010) | — | Líder del proyecto |
