# ADR 0004 · Router de datos para avisar de cambios sin guardar al salir de una pantalla

- **Estado:** aceptada
- **Fecha:** 2026-12-05
- **Aprobó:** Líder del proyecto

## Contexto

El Planner pidió que solo se edite el plan que se ve (RN-101): cambiar un filtro o ir a otra pantalla con cambios sin guardar debe
avisar «Si no guarda, lo que hizo en esta pantalla se perderá», y lo no guardado no se conserva en la aplicación. El aviso al cambiar un
filtro vive en cada pantalla, pero el de navegar por el menú requiere detener la navegación antes de que ocurra. La app usaba
`BrowserRouter`, que no permite bloquearla: `useBlocker` de React Router 7 solo funciona con un router de datos
([documentación](https://reactrouter.com/api/hooks/useBlocker)).

## Opciones consideradas

1. **Migrar `src/App.tsx` a `createBrowserRouter` y usar `useBlocker`.** Avisa en el menú, en el botón Atrás y en cualquier `navigate`.
   Contra: toca el enrutamiento de toda la aplicación.
2. **Avisar solo al cambiar filtros y descartar en silencio al salir.** No toca el router. Contra: se pierde trabajo sin aviso en el caso
   más común, y no cumple RN-101.
3. **Interceptar los clics del menú.** Contra: no cubre Atrás ni las navegaciones programáticas; reimplementa lo que el router ya resuelve.

## Decisión

Opción 1. Las rutas se declaran igual que antes, con `createRoutesFromElements`, y `App` crea el router una vez al montarse.
`AvisoAlSalir` (dentro de `PlanesProvider`) bloquea solo cuando hay cambios sin guardar y la ruta cambia.

## Consecuencias

- Cualquier pantalla nueva puede usar las APIs de datos de React Router (`useBlocker`, loaders), y queda dentro de la misma
  declaración de rutas.
- Las pruebas que montan componentes con `useBlocker` necesitan un router de datos (`createMemoryRouter`); las páginas de planeación no
  lo usan directamente, por eso sus pruebas se montan sin router.
- Cerrar o recargar la pestaña sigue avisando con el diálogo del navegador (`beforeunload`), que no se puede personalizar.
