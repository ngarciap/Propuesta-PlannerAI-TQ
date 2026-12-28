# Propuesta · Planear evacuación y participación en SO Móvil, con un color por tabla

- **Estado:** implementada y verificada el 2026-12-28; aprobada por el Planner con los dos supuestos.
- **Tipo:** funcionalidad (cambia el comportamiento observable de PAN-09).

## Qué cambia

- SO Móvil muestra tres tablas apiladas con las mismas filas y columnas: Mercado, Evacuación y Participación.
- Filtro nuevo MARCA. Con «(Todas)» se ve el total TQ y no se digitan evacuación ni participación; con una marca se digitan ambas en la
  Nueva Proyección del año siguiente. El mercado se sigue digitando con solo filtrar el mercado.
- **Evacuación:** los trimestres, acumulados y total año suman los meses, igual que el mercado.
- **Participación:** se digita y se muestra en %, con un decimal. Todo período es Σ evacuación ÷ Σ mercado de los mismos meses, nunca el
  promedio ni la suma de los porcentajes (IND-02). Los agregados de varios mercados usan la misma fórmula.
- Digitar la participación de un mes recalcula su evacuación, y viceversa: manda la última digitada. Si cambia el mercado, se mantiene la
  que se digitó. Son las reglas actuales del motor, las mismas de la cuadrícula.
- Amarillo, «Guardar (N)», «Deshacer» y el aviso de cambios sin guardar cubren las tres tablas.

## Colores (tokens existentes, encabezados y cifras)

- Mercado: azul TQ (`secondary`) · Evacuación: turquesa (`teal`, con texto oscuro por contraste) · Participación: morado (`purple`).
- Las cifras de meses y resúmenes usan tonos claros del mismo color. El amarillo queda reservado para lo pendiente.

## Cómo

- **API** (`planeacion/schemas.py`, `service.py`): `POST /so-movil` recibe `marca` opcional y devuelve `marcas` y las columnas de mercado y
  de evacuación. La evacuación del año siguiente sale del mismo cálculo del motor. Una marca que no es del mercado responde 400.
- **WEB** (`soMovil.ts`, `SoMovilPage.tsx`, `plantillaSoMovil.ts`, tipos): el dibujo de la tabla se reutiliza para las tres; la participación
  se calcula en el navegador con las dos series.
- **Datos sintéticos** (`scripts/datos_demo.py`): se agregan `evacuacion_ppto` y `evacuacion_rev1` a `evacuacion_rev4`, que hoy no existen,
  con un generador aleatorio aparte para no mover las cifras actuales. Hay que regenerar la base local.
- Sin migraciones ni dependencias nuevas: los planes guardados ya admiten las tres variables.

## Alternativas

- Participación calculada en el navegador (elegida): los resúmenes ya se calculan allí y no se duplica la regla.
- Participación calculada en el servidor por período: obliga a enviar cada resumen y a tener dos formas de totalizar.

## Supuestos aprobados

1. El % ∆ y el Cump. % de la participación son relativos (de 10 % a 11 % = 10 % ∆), no diferencia en puntos porcentuales.
2. Los ritmos históricos trimestrales van en Mercado y Evacuación, no en Participación.

## Delta de documentación

- `docs/que-hace/so-movil.md`: se modifica (tablas, filtro, cálculo, colores, datos).
- `especificaciones/PAN-09`: nuevas RN y CA; se retira «no muestra el bloque SOM ni la participación». `MOD-01` si cambian IND-14 a IND-16.

## Verificación

- pytest: evacuación por marca y total TQ, efecto de cada variable en la otra, marca inválida, datos sintéticos actuales sin cambio.
- Vitest: participación de trimestre, acumulados y año ponderada por mercado, meses sin dato, edición por tabla, solo lectura con «(Todas)».
- E2E: digitar participación y evacuación, ver los resúmenes, guardar y encontrar lo mismo en Planeación Tabla.
- Las aserciones actuales no cambian, salvo la solicitud exacta, que ahora lleva `marca`. Los datos de prueba de tres archivos se
  ampliaron con los campos nuevos del contrato.

## Diferencias con lo propuesto

- Salir de una celda sin cambiar su texto ya no fija la cifra redondeada (celda compartida con Planeación Tabla).
- Borrar una cifra que no estaba digitada ya no deja un cambio pendiente en SO Móvil.

## Fuera de alcance

- Digitar trimestres, acumulados o totales; repartir un total TQ entre marcas; cobertura y colocación en SO Móvil.
- Fijar evacuación o participación por chat con el agente «Cifras», que sigue trabajando solo sobre el mercado.
- Cambiar colores en otras pantallas.
