# Propuesta · «Visualizar forecast» en la Gráfica

- **Estado:** aprobada por el usuario e implementada el 2026-12-28.
- **Tipo:** funcionalidad (RN-138).

## Qué cambia

Un botón muestra en la gráfica el forecast de mercado (barras) y de participación (rombos) en naranja, con una transición de un segundo: las barras
suben y los rombos aparecen de izquierda a derecha.

## Delta de `docs/que-hace/`

- Modifica `grafica.md`. Especificación: RN-138, CA-11-19 y CA-11-20 en PAN-11.

## Alternativas

- Animación propia de ECharts, activa solo en las dos series nuevas (elegida): las demás no se mueven y no hay dependencias nuevas.
- Animar con CSS o SVG propio: duplica lo que ECharts ya hace.

## Ajuste del 2026-12-28, pedido por el usuario

- Al apagarlo, la transición ocurre al contrario: las barras bajan y los rombos se van de derecha a izquierda.
- Los rombos van en un naranja más oscuro que las barras.
- El forecast también va en la tabla, en dos filas que solo se ven con el botón encendido.
- El recuadro del cursor se cortaba: ahora se ve completo y omite las series sin cifra.
- Las filas del forecast en la tabla aparecen y se van desvaneciéndose.

## Fuera de alcance

Forecast de competidores, recordar el botón al recargar y animar las demás series.
