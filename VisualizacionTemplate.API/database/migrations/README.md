# Migraciones de la base de datos (Alembic)

El esquema de la base solo cambia con las revisiones de `versions/`. No hay creación automática de tablas a partir de los modelos.

**Para agregar o cambiar una migración, sigue el skill [`migraciones-alembic`](../../../.claude/skills/migraciones-alembic/SKILL.md).** Este documento explica el
mecanismo.

## Cómo se aplican

- **Al arrancar la API.** Con base de datos (`BE_USE_MOCK` distinto de `BACK_MOCK`, o `BACK_MOCK` con `BE_DB_NAME` configurado: ADR 0002), el ciclo de vida de `main.py` ejecuta `alembic upgrade head` antes de atender
  solicitudes, con la cuenta de la aplicación (`BE_DB_USER`), que necesita permisos de lectura, escritura y DDL sobre la base. Con `BACK_MOCK` y sin `BE_DB_NAME` no se migra. El pipeline no
  ejecuta nada.
- **Una sola vez aunque arranquen varios procesos.** `env.py` toma un bloqueo exclusivo de SQL Server (`sp_getapplock`, recurso `alembic-upgrade`) sobre la conexión de
  la migración. Los demás workers, instancias o slots esperan lo que tarde y, al obtenerlo, encuentran la base al día. La espera no tiene límite propio: el tope es
  el límite de arranque del contenedor (`WEBSITES_CONTAINER_START_TIME_LIMIT`, 230 s por defecto; súbelo si una migración larga lo necesita). Si el proceso que migra
  muere, SQL Server libera el bloqueo con su sesión.
- **Si falla, el proceso no atiende.** La excepción sale del ciclo de vida y la revisión se deshace (SQL Server admite DDL en una transacción).
- **La base de datos debe existir.** La migración no la crea.
- **Sin `BE_DB_USER` ni `BE_DB_PASS`** la conexión usa la autenticación integrada del sistema operativo (`Trusted_Connection`).

## Revisiones

- Archivo `AAAAMMDD_<id>_<descripcion>.py`: la fecha ordena los archivos y el id lo genera Alembic, así que dos personas trabajando en paralelo nunca chocan de id.
- **El orden lo fija la cadena `down_revision`**, que es lineal: una sola cabeza.
- Se generan con `alembic revision --autogenerate` a partir de los modelos y se revisan antes de aplicarlas.
- Las restricciones e índices toman el nombre de la convención de `Base` (`common/base_model.py`), igual en todos los ambientes.
- Los datos iniciales están **congelados** en la revisión: no importan código de la aplicación.
