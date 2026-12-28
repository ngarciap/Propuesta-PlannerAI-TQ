# Propuesta · Pantalla «Configuración» con el corte de los reales

- **Estado:** implementada el 2026-12-28; aprobada por el Líder del proyecto.
- **Tipo:** funcionalidad nueva (PAN-07, RN-125 a RN-129).

## Qué cambia

El Administrador elige el último mes con real, o lo deja en «Automático». Todas las pantallas de planeación siguen ese corte.
Además, una cifra digitada y luego borrada deja de contar en un mes cerrado; antes bastaba con que quedara en el historial del plan para
que fallara.

## Delta de `docs/que-hace/`

Añade `configuracion.md`; modifica `so-movil.md` y `espacio-de-planeacion.md`. ADR 0006.

## Alternativas

Ver ADR 0006.

## Pruebas

`tests/modules/configuracion/test_corte.py` (unitarias y de integración con SQL Server), `ConfiguracionPage.test.tsx` y
`tests/e2e/configuracion.spec.ts`, que corre sola después de las demás porque el corte es global.

## Fuera de alcance

Corte por país, línea o mercado; cargar reales; editar el año en curso en SO Móvil; RN-71 y RN-72.
