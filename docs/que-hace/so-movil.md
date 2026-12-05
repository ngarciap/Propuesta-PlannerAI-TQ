# SO Móvil (`/so-movil`)

Especificación: PAN-09 y MOD-01 (IND-01, IND-14 a IND-17) en `especificaciones/`.

## Qué hace hoy

- Pantalla propia en el menú «SO Móvil», solo para el rol Planner. Replica el informe «SO MOVIL» del libro de presupuesto de mercados:
  el mercado por años en columnas y por meses, trimestres, acumulados de 6 y 9 meses, total año y año móvil en filas, cada resumen con
  su % ∆.
- **Filtros:** escenario (PPTO o 1RA. a 4TA. REV.), país, tipo venta, línea («(Todas)» suma todas) y mercado («(Todos)» suma los de la
  línea).
- **Columnas:** cinco años de real, PPTO del año, las cuatro revisiones con su Cump. % contra el PPTO y su aproximación del año siguiente,
  REAL con Cump. % contra el PPTO, % ∆ y Cump. % contra la revisión vigente, PPTO de los dos años siguientes, Nueva Proyección y
  Proyección Pronóstico de tres años.
- **Nueva Proyección:** el año en curso es real en los meses cerrados y el escenario en los abiertos; el año+2 es el PPTO del año+2; el
  año+1 es el plan de mercado del motor de PAN-01 y arranca en el forecast. Solo el año+1 se edita, y solo con un mercado filtrado:
  escribir una cifra fija ese mes; dejarla vacía la libera.
- **Ritmos históricos:** ritmo de cada trimestre frente al anterior en cada columna, y el PROM 5 AÑOS de los históricos sin atípicos con
  sus límites.
- No muestra las filas de tendencia ni el bloque SOM del libro.

## Cómo funciona

- `POST /api/Planeacion/so-movil` recibe los filtros y los planes del navegador (`contexto` y `operaciones`, como en
  `/calcular`). Devuelve el año en curso, el mes de corte, los mercados de la línea, si se puede editar y, por columna, sus 12 meses
  (`cifra`) o qué columnas compara (`cumplimiento`, `variacion`), con la columna contra la que se calculan el % ∆ y el año móvil.
- Las cifras de un nivel agregado son la suma de los mercados (el mercado se repite en cada marca de la base y se toma una vez). Para el
  año+1 el servidor parte del forecast de cada mercado y, por cada plan del navegador de ese año, país y tipo venta, corre el motor de
  PAN-01 (`calcular`) y reemplaza los mercados de esa línea.
- El navegador (`services/soMovil.ts`) arma las filas: sumas, año móvil, cumplimiento y variación sobre los meses en que la cifra existe,
  ritmos y promedio sin atípicos.
- El plan es el mismo de la cuadrícula: un proveedor de React (`PlanesProvider`, alrededor del layout) lo guarda por contexto, de modo
  que lo digitado aquí aparece en `/planeacion` y viceversa. Se pierde al recargar la página.
- El endpoint exige el rol Planner y solo existe con `BE_USE_MOCK=BACK_MOCK`. Un mercado que no es de la línea responde 400.

## Datos

Usa las columnas `mercado_real`, `mercado_fcst`, `mercado_ppto` y `mercado_rev1` a `mercado_rev4` de la base plana de
`scripts/datos_demo.py`.

## Dudas

- RN-87 (contra qué columna se compara cada una) y RN-88 (Cump. % contra la revisión vigente) son supuestos por validar con el negocio.
