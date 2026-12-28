# ADR 0006 · El corte de los reales se aplica al leer la base

- **Estado:** aceptada
- **Fecha:** 2026-12-28
- **Aprobó:** Líder del proyecto

## Contexto

El corte se deducía del último mes con real de la base plana. El negocio pidió que el Administrador pueda modificarlo (PAN-07), y lo usan
los cálculos de todas las pantallas de planeación y el asistente.

## Opciones consideradas

1. **Vaciar los reales posteriores al corte al leer la base.** Un solo punto; los cálculos no cambian. Contra: cada consulta lee el corte
   en SQL Server.
2. **Pasar el corte como parámetro a cada cálculo.** Explícito. Contra: toca todos los cálculos y el que se olvide queda con otro corte.
3. **Corte en una variable de entorno.** Sin tabla. Contra: exige reiniciar, no queda quién lo cambió y no se edita desde la aplicación.

## Decisión

Opción 1, con el corte en la tabla `CORTE_REALES` (una fila, con versión para rechazar guardados sobre una versión anterior). Vacío
significa automático. La lectura queda en caché por archivo y corte.

## Consecuencias

- Con una base configurada, las consultas de planeación dependen de SQL Server aunque los datos estén en Parquet.
- La fuente debe traer el forecast de los meses cerrados del año en curso; si no, devolver el corte los deja vacíos.
- En DESA el mismo corte tendrá que aplicarse en la consulta a SQL Server.
