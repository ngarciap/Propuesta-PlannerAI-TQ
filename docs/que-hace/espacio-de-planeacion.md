# Espacio de planeación (`/planeacion`)

Especificación: PAN-01, PAN-03 y MOD-01, MOD-02 en `especificaciones/`. Decisión de arquitectura: [ADR 0001](../adr/0001-motor-de-calculo-en-python-desde-mock.md).

## Qué hace hoy

- Una sola pantalla, «Planeación > Tabla» en el menú, con los filtros, la cuadrícula y los dashboards. Solo la ve el rol
  Planner (`ERPTQ.Propuesta-PlannerAI-TQ.Planner`).
- **Filtros.** País, línea, mercado, marca y tipo venta son los mismos de la [Gráfica](grafica.md) y [SO Móvil](so-movil.md); el año (en curso o
  siguiente) solo se elige aquí. Mercado y marca filtran las filas y las listas de los dashboards, no el total línea ni «Marcas foco». Con
  «(Todas)» las líneas se usa la del mercado elegido; sin mercado, pide elegir uno de los dos, y si el mercado está en varias líneas pide la línea.
- **Cuadrícula.** Muestra por mes y por total (T1 a T4, resto de año y año) el mercado de cada mercado de la línea; la participación,
  evacuación, cobertura, colocación, inventario y días de inventario de cada marca TQ; y el total línea. El Planner escribe en una
  celda mensual (la fija; vacía la libera) o en un total (crea una restricción que se reparte por estacionalidad histórica, forma del
  forecast o partes iguales). Cada celda muestra si está fijada, repartida, calculada o es real cerrado (hasta el corte de
  [Configuración](configuracion.md)); en un mes cerrado manda el real aunque antes se hubiera digitado una cifra o un evento. Por marca elige qué se mantiene
  si cambia el mercado (participación o evacuación). «Marcas foco» fija la evacuación anual de algunas marcas y el total línea, y reparte
  el resto por peso histórico o forecast. Lo digitado queda en amarillo hasta «Guardar»; «Deshacer» vuelve a lo guardado de una vez y
  cambiar el contexto con cambios sin guardar pide confirmación ([Guardar y deshacer](guardar-planes.md)). Los días de inventario fuera del rango histórico se resaltan.
- **Dashboards.** Catálogo de cinco vistas (plan vs. forecast, puente de colocación, evolución del mercado, participación por competidor,
  inventario y días). La vista elegida se conserva al cambiar de pantalla y también se elige por voz. Los gráficos que entrega el [asistente](asistente.md) se pueden fijar y quitar. «Ver en la cuadrícula» lleva a la marca.

## Cómo funciona

- El navegador guarda, por contexto, la lista de operaciones del Planner, compartida con [SO Móvil](so-movil.md) y la [Gráfica](grafica.md), y cargada de lo
  guardado en SQL Server ([Guardar y deshacer](guardar-planes.md)). Cada cambio envía el contexto y la lista completa a
  `POST /api/Planeacion/calcular`; el servidor reconstruye el plan sobre la base plana y devuelve el bloque calculado. El cálculo no
  tiene estado en el servidor.
- El motor (`modules/planeacion/service.py`) aplica, en este orden: mercado (fijados y restricciones), participación o evacuación según
  el modo de cada celda (fijados, restricciones y marcas foco en el orden en que se dieron), cobertura, eventos e inventario. Una
  restricción reparte solo el residual entre los meses abiertos y no fijados; si otra operación posterior tomó todos sus meses, deja de
  aplicarse. Las contradicciones (cifra menor que lo ya fijado, marcas foco sobre el total línea, participaciones TQ de un mercado por
  encima de 100 %) se rechazan con 422 y el mensaje para el Planner.
- Línea, mercado y marca no forman una jerarquía (RN-165). El motor identifica cada marca por mercado y marca, y toda operación sobre una marca
  lleva ambos: sin `mercado` responde 400, y con uno que no es suyo, 422. Una marca en varios mercados sale una vez por cada uno, con el
  mercado en su nombre, y con sus propias cifras, inventario y alertas.
- Participación y cobertura se agregan como razón de sumas; inventario y días toman la foto del último mes del periodo; el total línea no
  muestra inventario (RN-77 abierta).
- `POST /api/Planeacion/simular` calcula el antes y el después de una propuesta sin cambiar nada; `POST /api/Planeacion/tablero` entrega la
  especificación de un gráfico (tipo, categorías, series, formato y fuente) que el frontend convierte en opciones de ECharts.
- El filtro de mercado y marca se aplica en el navegador sobre el bloque de la línea. `GET /api/Planeacion/contextos` entrega qué mercados tiene
  cada país y línea, y qué marcas TQ cada mercado.
- La pantalla publica su contexto y el mercado filtrado al asistente y se recalcula cuando el plan cambia desde el chat.
- Todos los endpoints exigen el rol Planner y solo existen con `BE_USE_MOCK=BACK_MOCK`.

## Datos

`scripts/datos_demo.py` genera la base plana sintética (2 países, 3 líneas, 4 mercados, 6 marcas TQ y 32 competidores, 2 tipos venta;
reales de 2021-01 a 2026-10 y forecast hasta 2027-12, más el total de Oracle EPM simulado y, para el mercado, el PPTO de 2026 y 2027
y cuatro revisiones de 2026 y 2027).

## Dudas

- RN-77 (inventario del total línea), RN-76 (cortes de viabilidad, propuesta por validar) y RN-78 (cifra de conciliación) siguen
  abiertas en la especificación.
