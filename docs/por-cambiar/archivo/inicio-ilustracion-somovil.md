# Propuesta · Ilustración de la tarjeta Planeación SOMóvil

- **Estado:** implementada el 2026-12-28; el usuario eligió la versión sin línea.
- **Tipo:** cambio visual en el inicio.

## Qué cambia

La ilustración de barras de «Planeación SOMóvil» pasa a evocar la hoja de [SO Móvil](../../que-hace/so-movil.md):

- Columnas separadas, cada una con su encabezado: históricos a la izquierda y escenarios a la derecha.
- La columna de meses en el medio, más clara.
- Bloques de tres meses y un trimestre resaltado.
- Una columna destacada a la derecha, la Nueva Proyección.
- Trazos cortos alineados a la derecha en lugar de cifras: es decorativa.
- Sin la línea de tendencia que tenía.

Las columnas separadas, la columna de meses y la proyección destacada la distinguen de «Planeación Tabla», que es una cuadrícula uniforme. El fondo azul, la
descripción y el enlace de la tarjeta no cambian.

Además, a pedido del usuario, las tarjetas pasan a llamarse «Planeación desde SOMóvil», «Planeación Tabular» y «Planeación desde la
Gráfica». El menú lateral conserva «SOMóvil», «Tabla» y «Gráfica».

También a pedido del usuario, el orden pasa a ser gráfica, SOMóvil y tabla, en las tarjetas y en el grupo «Planeación» del menú lateral.

Los mensajes del asistente (sin plan abierto) y de Configuración (cambio de corte rechazado) usan los mismos nombres.

## Delta de `docs/que-hace/`

- Modifica `inicio.md`: qué evoca la ilustración de SOMóvil y el nombre y el orden de las tarjetas.
- Modifica `menu-lateral.md`: el orden del grupo «Planeación».
- Modifica `asistente.md`, `configuracion.md`, `grafica.md` y `so-movil.md`, y `PAN-02`, `PAN-07`, `PAN-09` y `PAN-11`: los nombres nuevos.

## Alternativas

- **Sin línea (elegida por el usuario):** más limpia y más cercana a la hoja.
- **Con línea de tendencia:** se lee también como proyección, pero cruza las celdas.

## Archivos

- `src/pages/Inicio.tsx`: se reemplaza `IlustracionSoMovil`; lo que solo usaba la anterior se elimina.
- `src/components/Layout/menuItems.tsx`: el orden.
- `docs/que-hace/inicio.md` y `menu-lateral.md`.

## Verificación

`npm test`, `npm run lint`, `npm run build`, `npm run test:e2e -- inicio` y revisión visual en escritorio, tableta, móvil y con el
asistente abierto. Sin pruebas nuevas. Se ajustan dos existentes, con autorización
del usuario: el orden del menú en CA-07-05 y el texto del asistente en `PanelAsistente.test.tsx`.

## Fuera de alcance

Las demás ilustraciones y la pantalla de SOMóvil.
