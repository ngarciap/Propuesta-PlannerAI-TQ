# Guardar y deshacer el plan (`/planeacion`, `/so-movil` y `/grafica`)

Especificación: RN-92 a RN-95 y RN-101 en `especificaciones/reglas-generales.md`; CA-01-01 a CA-01-03 (PAN-01) y CA-09-11 a CA-09-16
(PAN-09). Decisión de
arquitectura: [ADR 0002](../adr/0002-planes-guardados-en-sql-server-desde-mock.md).

## Qué hace hoy

Lo que se dice de SO Móvil aplica igual a la [Gráfica](grafica.md).

- Lo que el Planner digita en una celda mensual de la cuadrícula o de la Nueva Proyección de SO Móvil se recalcula al instante y la celda
  queda en amarillo claro, con «sin guardar» en su título, hasta que se guarda. Los cambios que reparten sobre un periodo (totales,
  marcas foco, propuestas del asistente) cuentan como pendientes pero no se pintan.
- Solo hay cambios sin guardar en el plan que se ve. Cambiar un filtro de Planeación o de SO Móvil, o ir a otra pantalla por el menú,
  con cambios sin guardar abre el aviso «Si no guarda, lo que hizo en esta pantalla se perderá»: «Continuar sin guardar» descarta lo no
  guardado y sigue; «Seguir editando» deja el filtro y la pantalla como estaban. Lo no guardado no se conserva en ningún otro lado.
- Entre SO Móvil, la Gráfica y la Tabla se pasa sin aviso: lo no guardado sigue pendiente y se guarda o se deshace desde cualquiera. Una
  evacuación digitada en SO Móvil cuenta en «Guardar (N)» de la Gráfica aunque allí no tenga celda.
- «Guardar (N)» está en la barra de la cuadrícula y arriba del informe de SO Móvil. N son los cambios sin guardar del plan (lo agregado
  más lo guardado que se quitó) y guarda ese plan. Cada mes de una cifra fijada cuenta como un cambio (un reparto de trimestre
  son 3 y el del año, 12); las demás operaciones (participación, marcas foco, eventos) cuentan 1.
- «Deshacer» descarta de una vez todo lo no guardado y deja el plan como está guardado en la base, con los mismos filtros; se habilita
  solo si hay cambios sin guardar. No hay historial de ediciones.
- El asistente solo aprueba o revierte propuestas del plan que se ve; si la propuesta es de otro plan, lo dice y no cambia nada.
- Al abrir la aplicación se cargan los planes guardados. Si el Planner intenta cerrar o recargar la pestaña con cambios sin guardar, el
  navegador le pide confirmación.
- Si otro Planner guardó el mismo plan después de que este lo abrió, «Guardar» muestra que el plan cambió y que debe recargar; no guarda
  ninguno de los planes enviados y lo digitado sigue en amarillo.

## Cómo funciona

- `pages/usePlanes.ts` guarda, por contexto, el plan actual y el último guardado (operaciones y versión). Una operación está guardada si
  es el mismo objeto que se cargó o se envió al guardar; por eso una cifra igual digitada de nuevo sigue pendiente.
  `PlanesProvider` carga lo guardado al abrir la aplicación sin bloquearla: solo Planeación y SO Móvil esperan, con «Cargando planes
  guardados…» (`ConPlanesCargados`). Lo guardado no reemplaza un plan ya digitado en la sesión. Si no puede cargarlo, abre con el plan
  vacío y lo registra en la consola. `descartar()` vuelve a poner los planes guardados y quita los que nunca se guardaron.
- El aviso al cambiar de filtro lo pone `pages/useConfirmarSinGuardar.tsx` en cada pantalla. El de salir de la pantalla,
  `AvisoAlSalir` (`pages/SinGuardar.tsx`), dentro de `PlanesProvider`, con `useBlocker` de React Router: por eso la app usa un router
  de datos (`createBrowserRouter` en `src/App.tsx`). Solo se bloquea si cambia la ruta, no al volver a la misma
  ni entre `/so-movil`, `/grafica` y `/planeacion` (`COMPARTEN_PLAN`).
- `GET /api/Planeacion/planes` devuelve todos los planes guardados. `PUT /api/Planeacion/planes` recibe hasta 50 planes con la versión
  que el navegador conoce (0 si nunca se guardó), reemplaza sus operaciones y sube la versión, todo en una transacción. Una versión
  distinta de la guardada responde 409; el mismo plan dos veces en una solicitud, 400. Sin base configurada, ambos responden 503.
- Tabla `PLANES`: una fila por país · línea · tipo venta · año (única), `OPERACIONES` en JSON, `VERSION` y las columnas de auditoría
  (quién y cuándo creó y actualizó). Revisión `20261205_d0c62ed755fb_crear_planes`.
- `PAIS`, `LINEA` y `TIPO_VENTA` son llaves foráneas al `NOMBRE` de `DIM_PAIS`, `DIM_LINEA` y `DIM_TIPO_VENTA`: guardar un plan con un nombre que no está responde
  400 y no guarda ninguno de los enviados. Si un cargue corrige las mayúsculas de un nombre, el plan lo sigue. Revisión
  `20261231_4e1e59a7dd32_relacionar_planes_con_dimensiones`, que agrega a las dimensiones los nombres de los planes que ya existían. Los mercados y
  marcas de `OPERACIONES` no tienen llave.
- Los endpoints exigen el rol Planner. La base se usa cuando
  `BE_DB_NAME` está configurado (`core/database.hay_base()`).

- Al arrancar, después de las migraciones, la API completa el `mercado` de las operaciones de marca guardadas sin él, en `PLANES` y en las
  propuestas de `CONVERSACIONES` (`modules/planeacion/conversion.py`). Repetirlo no cambia nada y no sube la versión. Si la marca no está en
  un único mercado de la línea, deja el plan o el chat igual y lo registra como error. Sin datos de mercados cargados no convierte nada:
  después del primer cargue hay que reiniciar la API. Un plan o un chat que no cumple el esquema vigente no se muestra.

## Dudas

- RN-31 pide auditar cada cambio de celda con su valor anterior y nuevo; hoy solo queda quién y cuándo guardó el plan.
