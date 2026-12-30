---
id: PAN-12
nombre: Viabilidad del plan
tipo: tablero
ruta: /viabilidad
roles: [Planner]
modelo: MOD-02
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-12 · Viabilidad del plan

**Objetivo:** ¿el plan del año siguiente es viable frente a la historia y a los escenarios anteriores, y cuánto se separa del forecast?
**Fuera de alcance:** guardar o exportar una evaluación; cambiar los márgenes desde Configuración; comparar versiones guardadas del plan (PAN-05); editar cifras.
**Quién lo usa:** el Planner, antes de guardar el plan o al recibir una cifra propuesta, desde el menú o pidiéndolo al asistente.

- **RN-154** 🟨 Propuesta, por validar con los Planners: dentro del rango de referencia es verde; por fuera es amarillo hasta un margen y rojo más allá. En los ritmos la referencia es el promedio de 5 años sin atípicos de SO Móvil (IND-17): verde hasta 3 pp de diferencia, amarillo hasta 8 pp. Los márgenes de los demás son 3 pp en crecimiento, 0,5 pp en el peso de cada mes, 3 pp contra los escenarios y 1 pp sobre el techo de participación (RN-76).
- **RN-155** 🟩 El veredicto y la conclusión los calculan reglas y no la IA — porque la misma cifra debe dar siempre el mismo veredicto y las cifras del plan no salen al proveedor.
- **RN-156** 🟩 La comparación contra el forecast es informativa: no cambia el veredicto — porque alejarse del forecast es una decisión del Planner.
- **RN-157** 🟩 «Evalúa la viabilidad», escrito o hablado, responde el veredicto en el chat y abre esta pantalla. Es la única excepción a RN-139. No pide descartar lo que está sin guardar: lo evalúa. Si solo se fija una participación (RN-57), el chat ofrece un botón y no cambia de pantalla.
- **RN-158** 🟩 Se evalúa el mercado y la marca filtrados sobre el plan del año siguiente, con lo que está sin guardar. Sin marca se evalúa el total TQ, sin techo de participación; sin mercado se pide uno. Una participación dicha («¿es viable 18 % para Marca A?») se evalúa como supuesto en cada mes y no entra al plan.
- **RN-159** 🟩 «Escenarios anteriores» son el PPTO y las revisiones ya abiertas de SO Móvil. Todos se miden sobre la misma base: el estimado del año en curso que se ve.

- **RN-160** 🟩 Al abrir, un recorrido de unos 3 segundos muestra en SO Móvil el promedio de 5 años sin atípicos de los ritmos y los de la Nueva Proyección, y los lleva a la tabla — porque el Planner debe saber dónde verlos cuando planea. No tapa el veredicto, se puede saltar y, si el equipo pide reducir el movimiento, no sale.
- **RN-161** 🟩 El mercado se compara con el forecast en la Gráfica de PAN-11, sin su tabla — porque es el informe oficial donde se evalúan los mercados. Va sin competidores, Vta Normalizada ni PPTO del año en curso, para que se lea la comparación.

## Filtros

**Qué ve:** Escenario, País, Tipo venta, Línea, Mercado y Marca en una fila.
**Filtros:**
- Los de PAN-11, con sus predeterminados y dependencias, y compartidos con ella (RN-121). El escenario define el estimado del año en curso.
**Captura:** `planeacion-viabilidad-filtros`

- **CA-12-03** Elige «(Todos)» en Mercado → se lee «Filtre un mercado para evaluar la viabilidad de su plan.», sin veredicto.

## Veredicto

**Qué ve:** el veredicto con su color, la conclusión escrita, el mes de corte de los reales y cuántos cambios sin guardar incluye.
**Qué puede hacer:** quitar el supuesto de participación para evaluar el plan.
**Indicadores:** IND-21.
**Captura:** `planeacion-viabilidad-veredicto`

- **CA-12-01** Abre «Planeación > Viabilidad» → se ven el veredicto, los cinco componentes resumidos y el mercado contra el forecast.
- **CA-12-02** Digita 99.999 en enero en SO Móvil sin guardar y escribe «Evalúa la viabilidad» → se abre Viabilidad sin aviso, dice «1 cambio(s) sin guardar», la mensualización muestra enero fuera de rango y el chat trae la misma conclusión.
- **CA-12-04** Escribe «¿Es viable 40 % para Marca C?» → la pantalla dice «Poco viable» con la participación supuesta; al quitar el supuesto evalúa el plan.
- **CA-12-05** Escribe «Fija la participación de Marca C en 12 %» → sigue en SO Móvil y el chat ofrece «Ver la evaluación completa»; al pulsarlo, el techo se mide con 12,0 %.

## Componentes

**Qué ve:** los ritmos en una fila por trimestre (mercado y evacuación, con el promedio de 5 años sin atípicos, la diferencia y su resultado); el crecimiento, los escenarios y el techo en una línea cada uno; y de la mensualización, solo los meses fuera de rango.
**Qué puede hacer:** abrir «Ver datos» para el valor de cada año o escenario; pulsar «Ver en SO Móvil» en ritmos, crecimiento y mensualización para ver esas celdas en el informe.
**Indicadores:** IND-20, IND-13, IND-16 e IND-15, en tablas.
**Captura:** `planeacion-viabilidad-componentes`

- **CA-12-06** Abre la pantalla → el año por año está cerrado; con «Ver datos» de Mensualización se ven los doce meses de mercado y evacuación.
- **CA-12-07** Abre la pantalla → SO Móvil se acerca al promedio de 5 años de los ritmos y luego a los de la Nueva Proyección, sus cifras llegan a la tabla y el informe se va. Se salta con un clic, Esc o «Saltar», y no se repite al cambiar un filtro.
- **CA-12-08** Pulsa «Ver en SO Móvil» en Crecimiento → el informe se acerca al % ∆ del total del año de la variable más alejada de su rango.
- **CA-12-09** Con el movimiento reducido en el equipo → no hay recorrido al abrir; «Ver en SO Móvil» muestra las celdas quietas hasta cerrarlo.

## Mercado contra forecast

**Qué ve:** la Gráfica de Mercados con el real, el plan, el forecast, las tendencias de corto y largo plazo y la participación de la marca (o el total TQ) con su forecast; sobre cada mes del año siguiente, la diferencia del plan contra el forecast. Encima, una frase con la diferencia del año contra el forecast y las dos tendencias; debajo, la diferencia del año en participación, evacuación, cobertura y colocación.
**Qué puede hacer:** abrir la Gráfica completa con los mismos filtros y el forecast visible.
**Indicadores:** IND-08, IND-01, IND-02 e IND-19, en gráfica.
**Captura:** `planeacion-viabilidad-forecast`

- **CA-12-10** Digita 60.000 en enero en SO Móvil y baja hasta la gráfica → solo enero lleva la diferencia y la frase dice que el plan queda por encima del forecast; no hay competidores.
- **CA-12-11** Baja hasta la gráfica → al verse casi completa, en 3 segundos entran las tendencias, el plan, el forecast y las diferencias. Si sale de la vista y vuelve, se repite; no corre mientras se ve el recorrido de SO Móvil.

## Lo que no hace

- No cambia el plan ni impide guardarlo.
- No evalúa el año en curso.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-30 | Versión inicial | Pedido del Planner | — | Líder del proyecto |
| 0.2 | 2026-12-30 | Componentes resumidos, recorrido desde SO Móvil (RN-160) y Gráfica en lugar de la tabla del forecast (RN-161) | Pedido del Planner | — | Líder del proyecto |
