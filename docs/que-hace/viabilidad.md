# Viabilidad del plan (`/viabilidad`)

Especificación: PAN-12 y MOD-02 (IND-08, IND-13, IND-20 e IND-21) en `especificaciones/`.

## Qué hace hoy

- Pantalla del menú, «Planeación > Viabilidad», solo para el rol Planner. Evalúa el plan del año siguiente del mercado y la marca filtrados,
  incluido lo que está sin guardar. Comparte los filtros con SOMóvil, la Gráfica y la Tabla. Sin marca evalúa el total TQ; sin mercado pide uno, y pide la línea si el mercado está en varias.
- **Veredicto:** «Viable», «Viable con reservas» (un componente en rojo o dos en amarillo) o «Poco viable» (dos o más en rojo), con una
  conclusión escrita que cita las cifras que se salen. Lo calculan reglas, no la IA.
- **Cinco componentes**, cada uno con su resultado. Los cuatro primeros miden el mercado y la evacuación:

  | Componente | Rango de referencia | Amarillo hasta |
  |---|---|---|
  | Ritmos trimestrales | Promedio de 5 años sin atípicos de SOMóvil («PROM 5 AÑOS»), ± 3 pp | 8 pp de diferencia |
  | Crecimiento | Mínimo y máximo de los crecimientos de los años cerrados | 3 pp por fuera |
  | Mensualización | Mínimo y máximo del peso de cada mes en el año | 0,5 pp por fuera |
  | Contra escenarios | Mínimo y máximo del PPTO y las revisiones ya abiertas, sobre el mismo estimado del año en curso | 3 pp por fuera |
  | Techo de participación | Máximo histórico de la marca en ese mercado menos lo que ganaron los competidores; solo con marca | 1 pp por encima |

  Sin historia suficiente un componente dice «Sin datos», no cuenta para el veredicto y la conclusión lo menciona.
- **Resumen y datos:** los ritmos van en una fila por trimestre, con el promedio de 5 años y la diferencia en puntos; el crecimiento, los escenarios y el techo, en una línea; la mensualización muestra
  solo los meses fuera de rango. El valor de cada año, mes o escenario está en «Ver datos», cerrado al entrar.
- **Recorrido desde SOMóvil:** cada vez que se abre la pantalla, durante unos 3 segundos, SOMóvil se acerca al «PROM 5 AÑOS» de los ritmos del mercado y a los de la
  Nueva Proyección, y esas cifras viajan a la tabla. No tapa el veredicto; se salta con un clic, Esc o «Saltar»; cambiar un filtro o bajar hasta dejarlo atrás lo termina.
  «Ver en SOMóvil» lo repite para ritmos, crecimiento y mensualización, sobre la variable y el período más alejados del rango.
- **Mercado contra forecast:** la Gráfica de Mercados sin su tabla y con solo lo que se compara: real, plan, forecast, tendencias de corto y largo plazo, y la
  participación de la marca o el total TQ. Cada mes con diferencia la lleva encima. Al llegar a ella se completa por pasos en 3 segundos, y se repite si sale de la vista y se vuelve; antes solo se ve el real. Una frase
  dice cuánto se separa el año del forecast y de las tendencias, y otra, la diferencia en las demás variables. No cambia el veredicto.
- Si el equipo pide reducir el movimiento, no hay recorrido al abrir, «Ver en SOMóvil» queda quieto hasta cerrarlo y la gráfica aparece completa.
- Si SOMóvil o la Gráfica no cargan, se avisa en su sección y lo demás se ve igual.
- **Desde el asistente:** «evalúa la viabilidad» responde la conclusión y abre la pantalla, por escrito o con «Hablar», sin avisar por los cambios
  sin guardar si es el plan que se ve. Si el mismo mensaje cambia el plan, se evalúa con el cambio.
- **Supuesto:** «¿es viable 18 % para Marca A?» evalúa esa participación en cada mes sin tocar el plan. Queda en la dirección de la página y se
  quita con un botón.
- No edita ni guarda cifras. Los cambios pendientes se guardan desde SOMóvil, la Gráfica o la Tabla.

## Cómo funciona

- `POST /api/Planeacion/viabilidad` recibe los filtros de SOMóvil, los planes y, si hay, la participación supuesta. Exige el rol Planner y solo
  existe con `BE_USE_MOCK=BACK_MOCK`.
- `modules/planeacion/viabilidad.py` parte de las columnas del informe de SOMóvil y del motor del plan. Los márgenes están en `MARGENES` y `CERCA_DEL_PROMEDIO`.
- La herramienta `evaluar_viabilidad` del Analista usa la misma función, así que el chat y la pantalla dicen lo mismo. La respuesta trae
  `veredicto`, `evaluacion` (a dónde ir) y `navegacion` cuando la pantalla se abre sola.
- Los ritmos se calculan también en el navegador para SOMóvil (`services/soMovil.ts`). Las dos versiones se prueban con los mismos casos: CV-16-01
  y CV-17-01.
- La evaluación trae las diferencias de cada mes (`forecast_mensual`) y las del año contra las tendencias (`tendencias`): el navegador no las calcula.
- Después de evaluar, la página pide `/so-movil` y `/grafica` con los mismos planes; si hay un supuesto, lo agrega a esos planes (`conSupuesto`).
- `pages/RecorridoSoMovil.tsx` dibuja la misma `TablaSoMovil`, en lectura, y la mueve con la API de animación del navegador. `trayectoDe` dice qué celdas
  (`data-celda`) enfoca y a qué cifras (`data-destino`) llegan. Si cambia la clave de una columna o fila de SOMóvil, hay que cambiarla allí.
- `pages/MercadoContraForecast.tsx` usa `opcionComparada`, que parte de las mismas series de la Gráfica (`services/grafica.ts`). La gráfica se
  monta antes de llegar, con lo demás transparente: ECharts corta la animación si el tamaño se ajusta mientras corre.
- En el navegador: `pages/ViabilidadPage.tsx` y `services/viabilidad.ts`; la apertura desde el chat, en `pages/useConversacion.tsx`.
- Pruebas: `tests/modules/planeacion/test_viabilidad.py`, `tests/modules/asistente/test_viabilidad.py`, `ViabilidadPage.test.tsx` y
  `tests/e2e/viabilidad.spec.ts`.

## Dudas

- Los márgenes no están validados con los Planners (RN-154). Con los datos sintéticos, el forecast sin modificar casi siempre sale con algún amarillo.
- Un chat reabierto conserva el veredicto de cuando se preguntó; la pantalla evalúa el plan actual.
