# Propuesta · Repartir un total de línea, mercado o marca

- **Estado:** implementada el 2026-12-31; plan aprobado por el usuario.
- **Tipo:** herramienta nueva del Planificador, `distribuir_total`.

## Qué cambia

El Planner cambia el mercado o la evacuación en un nivel superior y el asistente lo reparte según el peso actual de lo que lo compone, con marcas o
mercados sin tocar. El SOM se recalcula por marca, mercado y mes. Un plan admite 2.000 operaciones en lugar de 500, y una propuesta también, en lugar de 50.

## Delta de `docs/que-hace/`

- Modifica `asistente.md` y `herramientas.md`.
- Especificación: `PAN-02` añade RN-168 a RN-171 y CA-02-25; `PAN-10` ajusta RN-107 y CA-10-01; el PRD §10.6 añade la herramienta.

## Alternativas

- **Ampliar `redistribuir_marcas`:** solo cubre evacuación, exige una cifra por marca foco y rehace los meses por estacionalidad.
- **Guardar el total y recalcularlo en el motor:** ocupa menos, pero un cargue nuevo movería cifras ya guardadas.
- **Traducirlo a cifras por mes (elegida):** no cambia el motor ni los planes guardados; a cambio, el total no queda amarrado.

## Medición del límite

Línea sintética de 10 mercados y 60 marcas, en el equipo local: el cálculo tarda 45 ms con 500 y con 2.000 operaciones; 2.000 pesan 529 KB.

## Fuera de alcance

Totales de varias líneas o de país, editar el total en las pantallas, pedir diferencias («súbele 3.000») y cambiar `redistribuir_marcas`.
