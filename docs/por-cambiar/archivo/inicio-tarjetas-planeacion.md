# Propuesta · Inicio con tarjetas de planeación

- **Estado:** implementada el 2026-12-28; aprobada por el usuario.
- **Tipo:** cambio de comportamiento observable.

## Qué cambia

Los botones **Planear** e **Informes** del inicio (`/`) se reemplazan por tarjetas, al estilo del menú de Oracle EPM pero con más
información:

- **Planeación SOMóvil** → `/so-movil`. Se planea: mercado del año siguiente. Nivel: país, línea, mercado y tipo de venta. Compara con:
  5 años de real, PPTO y revisiones.
- **Planeación Tabla** → `/planeacion`. Se planea: mercado, participación, evacuación y cobertura. Nivel: marca, por mes, trimestre y
  año. Incluye: marcas foco, inventario y 5 tableros.
- **Informes**: franja discreta con «Próximamente»; sigue sin destino.

Cada tarjeta de planeación es un enlace completo con una ilustración abstracta (sin cifras, para que no parezcan datos reales), título,
descripción, tres datos y la acción. Al pasar el cursor o enfocar con el teclado cambian el borde y la sombra.

Arriba van el título «¿Qué va a planear hoy?» y la cantidad de planes guardados. El dato ya está en el navegador (`usePlanes`), no
agrega llamadas al API, y se oculta si no hay planes o no se pudieron cargar.

Las tarjetas de planeación y la cantidad de planes solo aparecen para el rol Planner; Informes, para todos. En pantallas angostas las
tarjetas van una debajo de otra.

Para que el nombre sea el mismo en toda la aplicación, el menú lateral y el título del Header pasan de «SO Móvil» y «Planeación» a
«Planeación SOMóvil» y «Planeación Tabla». Las rutas no cambian.

## Delta de `docs/que-hace/`

- Modifica `inicio.md`: describe las tarjetas en lugar de los botones.
- Modifica `so-movil.md` y `espacio-de-planeacion.md`: el nombre de la opción del menú.
- Modifica `asistente.md` y `PAN-02`: el mensaje sin plan abierto usa los nombres nuevos (aprobado después).

## Alternativas

- **Tarjetas con información fija y planes guardados (elegida):** explica cuál espacio elegir, sin backend nuevo.
- **Tarjetas con indicadores en vivo (mercado, cumplimiento, alertas):** más llamativas, pero exigen elegir país y línea por defecto,
  definir los indicadores en la especificación y calcular en cada entrada al inicio. Conviene como cambio posterior.
- **Mosaico de íconos como el de EPM:** más simple, pero no da la información adicional que se pidió.

## Archivos

- `src/pages/Inicio.tsx`: tarjetas con `Link`, `Icon` y tokens de Tailwind; sin dependencias nuevas.
- `src/pages/Inicio.css`: se elimina.
- `src/components/Layout/menuItems.tsx`: los dos nombres.

## Pruebas

- `Inicio.test.tsx`: cada tarjeta lleva a su ruta; sin rol Planner no aparecen; la cantidad de planes se muestra y se oculta. Se
  conserva la de Informes.
- `tests/e2e/inicio.spec.ts`: del inicio a cada una de las dos pantallas.
- Pruebas existentes que cambian porque cambia el requisito: las que usan `inicio-planear` (el botón desaparece) y los localizadores del
  menú en `planeacion.spec.ts` y `so-movil.spec.ts`, porque su `data-testid` sale del título. `SinGuardar.test.tsx` no cambió: su
  enlace «Planeación» es propio de la prueba.
- Verificación: `npm test`, `npm run build`, `npm run test:e2e -- inicio` y revisión visual en escritorio y móvil.

## Fuera de alcance

Pantallas de SOMóvil y Tabla, el diseño del menú lateral y del Header, el destino de Informes, indicadores en vivo y modo oscuro.
