# Propuesta · «Guardar (N)» cuenta los meses cambiados, no las operaciones

- **Estado:** implementada y verificada el 2026-12-17; aprobada por el Líder del proyecto.
- **Tipo:** cambio de comportamiento observable (corrige una discrepancia entre el contador y los CA-02-04, CA-02-05 y CA-02-06).

## Qué cambia

`cambiosDe` (`usePlanes.ts`) cuenta hoy una unidad por operación sin guardar. Una instrucción del asistente que reparte un trimestre o el año
llega como **una** operación `FijarCeldas` con 3 o 12 meses, así que se lee «Guardar (1)» aunque haya 3 o 12 meses en amarillo.

Pasa a contar una unidad por cada mes de una operación `FijarCeldas` y una por cada operación de otro tipo (participación, marcas foco,
llenado de piscina…). Las operaciones guardadas que se quitan se cuentan igual. Un mes digitado a mano sigue contando 1.

## Delta de `docs/que-hace/`

- Modifica `guardar-planes.md` (qué cuenta «Guardar (N)»); verificar si `so-movil.md` repite la regla.
- Especificación: `PAN-01` (RN-92, «Guardar (N)») y `PAN-09` precisan que N cuenta meses fijados y otras operaciones. CA-02-04/05/06 no cambian.

## Alternativas

- **Contar meses de `FijarCeldas` (elegida):** coincide con lo que el Planner ve en amarillo y con los CA ya escritos; el cambio queda en una función.
- **Emitir una operación por mes desde el servidor:** el contador no cambia, pero ensucia el plan guardado y rompe el contrato de `FijarCeldas`.
- **Cambiar los CA a «Guardar (1)»:** deja un número que no corresponde a nada visible.

## Pruebas

- Unitaria de `cambiosSinGuardar`: un `FijarCeldas` de 3 meses cuenta 3; mezclado con otra operación suma 1; una cifra guardada que se quita cuenta por sus meses.
- E2E: CA-02-04, CA-02-05 y CA-02-06 (hoy fallan) pasan; CA-09-11 y las existentes de Planeación siguen igual.

## Riesgos

El mismo número gobierna «Deshacer», el aviso de cambios sin guardar y la pantalla de Planeación; solo cambia cuando hay una operación con varios
meses, que hasta ahora solo producen el asistente y SO Móvil.

## Fuera de alcance

Cómo se persisten las operaciones, el servidor, y cualquier cambio en las operaciones que no sean `FijarCeldas`.
