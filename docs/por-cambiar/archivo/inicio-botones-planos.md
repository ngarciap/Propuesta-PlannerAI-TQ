# Propuesta · Inicio con botones planos, sin el muñeco animado

- **Estado:** implementada y verificada el 2026-12-21; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable (lo pidió el usuario: quitar la animación de «Planear» e «Informes»).

## Qué cambia

Los botones **Planear** e **Informes** del inicio pierden el muñeco de palo y su animación, y quedan planos: sin sombra ni elevación al
pasar el cursor. Conservan su tamaño, texto, colores, el cambio de color al pasar el cursor, el borde de foco del teclado, la navegación
de Planear al SO Móvil, el rol Planner y el «Próximamente» de Informes.

## Delta de `docs/que-hace/`

- Modifica `inicio.md`: se elimina todo lo del muñeco y la Web Animations API; queda la descripción de los dos botones planos.
- Especificación: ningún `PAN` describe el inicio ni el muñeco; no cambia.

## Alternativas

- **Quitar el muñeco y su código (elegida):** cumple el pedido y no deja código muerto.
- **Ocultar el muñeco con CSS:** menos líneas tocadas, pero deja `muneco.ts` y la animación vivos sin uso (prohibido por §5).

## Archivos

- `src/pages/Inicio.tsx`: `BotonInicio` sin `Muneco` ni `useMuneco`.
- `src/pages/Inicio.css`: se borran los estilos `.muneco*` y `data-parte`, la sombra y el `translateY`.
- Se eliminan `src/pages/muneco.ts` y `src/pages/muneco.test.ts`.
- `src/test/setup.ts`: se quita la `AnimacionFalsa` (`Element.prototype.animate`).

## Pruebas

- Se eliminan, porque el requisito cambió: las de `muneco.test.ts`, las dos de animación de `Inicio.test.tsx` y la E2E del muñeco en
  `tests/e2e/inicio.spec.ts`.
- Siguen igual: navegación de Planear, Informes deshabilitado, Planear oculto sin el rol y la E2E del inicio al SO Móvil.
- Verificación: `npm test`, `npm run build` y `npm run test:e2e -- inicio`.

## Fuera de alcance

El resto del menú y del Header, los colores y tamaños de los botones, y darle destino a Informes.
