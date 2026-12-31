# Propuesta · Llegar de a poco a la cifra con la que cierra el año

- **Estado:** implementada el 2026-12-31; plan aprobado por el usuario.
- **Tipo:** herramienta nueva del Planificador, `ajustar_gradual`.

## Qué cambia

El Planner dice con qué cifra cierra diciembre y los meses abiertos llegan a ella de a poco. SOM y cobertura parten del último mes real y cambian lo mismo
cada mes; mercado y evacuación reciben una parte creciente del ajuste sobre su cifra actual, para conservar la estacionalidad.

## Delta de `docs/que-hace/`

- Modifica `asistente.md` y `herramientas.md`.
- Especificación: `PAN-02` añade RN-173 a RN-175 y CA-02-26; `PAN-10` ajusta RN-107 y CA-10-01; el PRD §10.6 añade la herramienta.

## Alternativas

- **Ampliar `fijar_celdas`:** es la herramienta por defecto; el modelo confundiría más fácil «SOM del año en 4 %» con «cerrar el año en 4 %».
- **Contar los pasos desde el último real:** con real a octubre y plan del año siguiente, enero saltaría tres pasos de una vez. Se cuentan desde el primer mes abierto.
- **Línea recta también en mercado y evacuación:** borraría la estacionalidad.

## Fuera de alcance

Llegar a la meta antes de diciembre, buscar la subida que deje el total del año en una cifra, una meta para varias marcas o para el SOM total de TQ, curvas que
aceleren o frenen y elegir el valor de partida.
