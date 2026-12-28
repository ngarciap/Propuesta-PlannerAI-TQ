# Propuesta · Reales en fondo blanco en la Nueva Proyección de SO Móvil

- **Estado:** implementada el 2026-12-28; aprobada por el Líder del proyecto.
- **Tipo:** cambio de formato visible (RN-124).

## Qué cambia

En el bloque «NUEVA PROYECCIÓN» de las tres tablas, los meses y trimestres con todos sus meses en real dejan el color y van en blanco.
Los estimados, el trimestre mixto y el año siguiente lo conservan. La regla usa el mes de corte del informe.

## Delta de `docs/que-hace/`

Modifica `so-movil.md`.

## Pruebas

E2E de CA-09-23 en `so-movil.spec.ts`, sobre las tres tablas.

## Fuera de alcance

El bloque de Pronóstico, las demás columnas y la Gráfica.
