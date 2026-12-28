# Propuesta · Accesos directos a los informes en el inicio

- **Estado:** implementada el 2026-12-28; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable.

## Qué cambia

Las tres tarjetas de planeación quedan como están. La franja punteada «Informes · Próximamente» de la parte inferior se reemplaza por
un bloque propio:

- Panel de fondo claro, separado de la planeación, con ícono, el título «Informes» y la frase «Consulta de resultados del plan».
- Dentro, cinco tarjetas pequeñas, solo con ícono, nombre y flecha: Análisis Corto Plazo, Análisis Largo Plazo, Gráficas 4 en 1,
  Gráficas 4 en 1 Rx y Visuales Presidencia. Sin ilustración ni ficha de datos, para que no compitan con las de planeación.
- Cada tarjeta es un enlace completo a la misma ruta del menú, con el mismo efecto de cursor y foco que las de arriba.
- La etiqueta «Próximamente» queda una sola vez, en el encabezado del bloque: los cinco informes todavía abren esa página.
- Cinco en fila si hay espacio; tres o dos por fila si el área es menor, y una por fila en móvil.
- El bloque lo ven todos los roles, igual que el grupo del menú.

## Delta de `docs/que-hace/`

- Modifica `inicio.md`: el bloque de informes en lugar de la franja sin destino.
- Modifica `informes.md`: también se llega desde el inicio.

## Alternativas

- **Tomar nombre, ícono y ruta de `menuItems.tsx` (elegida):** menú e inicio no se pueden desalinear.
- **Repetir la lista en `Inicio.tsx`:** permitiría una descripción por informe, pero duplica la lista y el contenido de los informes aún
  no está definido.

## Archivos

- `src/pages/Inicio.tsx`: el bloque; sin dependencias ni tokens nuevos.
- `src/pages/Inicio.test.tsx`, `tests/e2e/inicio.spec.ts` y los dos documentos del delta.

## Pruebas

- Cada tarjeta de informe lleva a su ruta y la ve también quien no es Planner.
- La prueba existente «Informes aún no navega» se reemplaza, porque el requisito cambia. Aprobado por el usuario.
- E2E: del inicio a un informe desde su tarjeta.
- Verificación: `npm test`, `npm run lint`, `npm run build`, `npm run test:e2e -- inicio` y revisión visual en escritorio y móvil.

## Fuera de alcance

El contenido de los informes, el menú lateral, las tarjetas de planeación y descripciones por informe.
