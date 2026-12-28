# Propuesta · Planear los meses estimados desde SO Móvil

- **Estado:** implementada el 2026-12-28; aprobada por el Líder del proyecto.
- **Tipo:** cambio de comportamiento (PAN-09, PAN-11, PAN-07; RN-86, RN-129 a RN-131).

## Qué cambia

Los meses estimados del año en curso se digitan en SO Móvil igual que el año siguiente, en el mismo plan de Planeación Tabla. El real que
llega reemplaza lo digitado, sin que el plan falle ni se rechace el corte.

## Delta de `docs/que-hace/`

Modifica `so-movil.md`, `configuracion.md`, `espacio-de-planeacion.md`, `grafica.md` y `asistente.md`.

## Alternativas

- **Un estimado por escenario:** exigiría guardar el escenario en cada plan; el Planner confirmó que es uno solo.
- **Seguir rechazando el real de un mes digitado:** cada mes obligaría a borrar el estimado antes de recibir el real.

## Pruebas

`test_so_movil.py`, `test_grafica.py`, `test_service.py`, `test_corte.py`, `test_cifras_llm.py`, `SoMovilPage.test.tsx`, `PanelAsistente.test.tsx`,
`usePlanes.test.tsx`, `so-movil.spec.ts` y `configuracion.spec.ts`.

## Fuera de alcance

Digitar estimados en la Gráfica o por el asistente desde SO Móvil, editar meses con real y repartir totales del año en curso.
