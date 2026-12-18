# Propuesta · Totales de trimestre y año, y crecimiento del año, por chat

- **Estado:** implementada y verificada el 2026-12-17; aprobada por el Líder del proyecto.
- **Tipo:** funcionalidad nueva (amplía el agente «Cifras» de SO Móvil).

## Qué cambia

La herramienta `fijar_cifras_mercado` suma un alcance (mes, trimestre, año). El servidor reparte el total (o el total que resulta de un
crecimiento) entre los meses abiertos del período, proporcional a lo que se ve, y entrega `FijarCeldas`.

## Delta de `docs/que-hace/`

- Modifica `asistente.md`.

## Alternativas

- `FijarCeldas` con los meses calculados (elegida): SO Móvil solo pinta y cuenta como fijadas esas celdas.
- `FijarRestriccion`: el motor reparte por estacionalidad, queda «viva», pero no se pinta ni se cuenta.

## Decisiones aprobadas

1. Se entrega `FijarCeldas`. 2. Crecimiento = % ∆ del total año de la Nueva Proyección del año siguiente frente a la del año en curso, según
el escenario en pantalla. 3. Los meses ya digitados se escalan junto con los demás para que el total quede exacto.

## Fuera de alcance

«Sube el trimestre X %», varios mercados o trimestres a la vez, Planeación.

## Ampliación (mismo día)

El crecimiento también se acepta para un trimestre, con base en el mismo trimestre de la Nueva Proyección del año en curso (RN-87). Sin cambio de diseño.
