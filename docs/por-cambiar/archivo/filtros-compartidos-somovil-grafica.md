# Propuesta · Filtros compartidos y paso sin guardar entre SO Móvil y la Gráfica

- **Estado:** implementada el 2026-12-28; aprobada por el Líder del proyecto.
- **Tipo:** cambio de comportamiento observable (RN-101 y RN-121).

## Qué cambia

- País, tipo de venta, línea, mercado y marca pasan a ser, como el escenario, una sola selección para las dos pantallas.
- Ir de una a la otra con cifras sin guardar no avisa ni las descarta. Cambiar un filtro o ir a otra pantalla sigue avisando.

## Delta de `docs/que-hace/`

Modifica `grafica.md`, `so-movil.md` y `guardar-planes.md`.

## Alternativas

- **Selección junto a los planes en `usePlanes.ts` (elegida):** donde ya vivía el escenario.
- **Filtros en la URL:** exige validar parámetros y no resuelve las cifras sin guardar.

## Pruebas

Unitarias en `SinGuardar.test.tsx` y `PlanesCompartidos.test.tsx`; E2E de CA-11-14 y CA-11-15 en `grafica.spec.ts`.

## Fuera de alcance

Los filtros de Planeación Tabla, conservar cifras pendientes al cambiar de filtro y el API.
