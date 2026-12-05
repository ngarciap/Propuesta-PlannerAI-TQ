# Guardar y deshacer el plan (`/planeacion` y `/so-movil`)

Especificación: RN-92 a RN-95 en `especificaciones/reglas-generales.md`; CA-01-01 (PAN-01) y CA-09-11 a CA-09-14 (PAN-09). Decisión de
arquitectura: [ADR 0002](../adr/0002-planes-guardados-en-sql-server-desde-mock.md).

## Qué hace hoy

- Lo que el Planner digita en una celda mensual de la cuadrícula o de la Nueva Proyección de SO Móvil se recalcula al instante y la celda
  queda en amarillo claro, con «sin guardar» en su título, hasta que se guarda. Los cambios que reparten sobre un periodo (totales,
  marcas foco, propuestas del asistente) cuentan como pendientes pero no se pintan.
- «Guardar (N)» está en la barra de la cuadrícula y arriba del informe de SO Móvil. N son los cambios sin guardar de todos los planes
  (lo agregado más lo guardado que se quitó). Guarda de una vez todos los planes con cambios, en cualquiera de las dos pantallas.
- «Deshacer» quita la última operación sin guardar del plan que se está viendo y se puede presionar varias veces; se deshabilita al
  llegar a lo guardado.
- Al abrir la aplicación se cargan los planes guardados. Si el Planner intenta cerrar o recargar la pestaña con cambios sin guardar, el
  navegador le pide confirmación.
- Si otro Planner guardó el mismo plan después de que este lo abrió, «Guardar» muestra que el plan cambió y que debe recargar; no guarda
  ninguno de los planes enviados y lo digitado sigue en amarillo.

## Cómo funciona

- `pages/usePlanes.ts` guarda, por contexto, el plan actual y el último guardado (operaciones y versión). Una operación está guardada si
  es el mismo objeto que se cargó o se envió al guardar; por eso una cifra igual digitada de nuevo sigue pendiente.
  `PlanesProvider` carga lo guardado al abrir la aplicación sin bloquearla: solo Planeación y SO Móvil esperan, con «Cargando planes
  guardados…» (`ConPlanesCargados`). Lo guardado no reemplaza un plan ya digitado en la sesión. Si no puede cargarlo, abre con el plan
  vacío y lo registra en la consola.
- `GET /api/Planeacion/planes` devuelve todos los planes guardados. `PUT /api/Planeacion/planes` recibe hasta 50 planes con la versión
  que el navegador conoce (0 si nunca se guardó), reemplaza sus operaciones y sube la versión, todo en una transacción. Una versión
  distinta de la guardada responde 409; el mismo plan dos veces en una solicitud, 400. Sin base configurada, ambos responden 503.
- Tabla `PLANES`: una fila por país · línea · tipo venta · año (única), `OPERACIONES` en JSON, `VERSION` y las columnas de auditoría
  (quién y cuándo creó y actualizó). Revisión `20261205_d0c62ed755fb_crear_planes`.
- Los endpoints exigen el rol Planner y, como el resto de la planeación, solo existen con `BE_USE_MOCK=BACK_MOCK`. La base se usa cuando
  `BE_DB_NAME` está configurado (`core/database.hay_base()`).

## Dudas

- RN-31 pide auditar cada cambio de celda con su valor anterior y nuevo; hoy solo queda quién y cuándo guardó el plan.
