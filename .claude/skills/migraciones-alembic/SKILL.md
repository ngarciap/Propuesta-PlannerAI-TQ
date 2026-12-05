---
name: migraciones-alembic
description: Skill para crear o cambiar el esquema de la base SQL Server con una revisión de Alembic que la API aplica sola al arrancar. Usar al agregar o modificar una tabla, columna, índice, restricción o datos iniciales de un modelo SQLAlchemy. No usar para mover cálculos del frontend al backend (eso es `viz-backend-query`).
---

# Migraciones de esquema con Alembic

El esquema de la base **solo** cambia con revisiones de Alembic en `database/migrations/versions/`. La API las aplica al arrancar, una sola vez aunque arranquen varios
workers o instancias. El mecanismo (bloqueo, cuenta, arranque) está en `database/migrations/README.md` del API; este skill es el procedimiento para escribir una revisión.

Cada repositorio tiene su propia base y todas sus tablas son de la aplicación, también las que llena el ETL: todas nacen y cambian aquí.

**Entrada:** el cambio de modelo que se necesita (tabla, columna, índice, restricción o datos iniciales).
**Salida:** el modelo SQLAlchemy actualizado y una revisión `AAAAMMDD_<id>_<descripcion>.py` generada por Alembic, revisada y verificada contra SQL Server.

Todos los comandos se ejecutan desde la carpeta del API. La primera revisión de la plantilla (`crear_fecha_cargue`) sirve de ejemplo.

---

## Pasos

### 1. Una base de prueba

Necesitas una base SQL Server **vacía y desechable**, nunca la de un ambiente compartido. Dónde corre (instalación local, contenedor, Azure SQL de desarrollo) es
decisión tuya. Apúntale con un `.env.local` en la carpeta del API:

```
BE_USE_MOCK=BACK_DB
BE_DB_HOST=<servidor>
BE_DB_PORT=1433
BE_DB_NAME=<base de prueba>
BE_DB_USER=<usuario>
BE_DB_PASS=<contraseña>
```

Con `BE_DB_USER` y `BE_DB_PASS` vacíos la conexión usa la autenticación integrada del sistema operativo (`Trusted_Connection`). Para un servidor con certificado
autofirmado agrega `BE_DB_TRUST_CERT=true`.

Llévala a la última revisión antes de generar la tuya: Alembic compara contra ella.

```bash
python -m alembic upgrade head
```

### 2. El modelo primero

Actualiza `models.py`. El modelo es la fuente de la revisión: Alembic la genera comparándolo con la base.

| Necesitas | Usa | No uses |
|---|---|---|
| Fecha y hora | `FechaHora` (`common/tipos_sql.py`, DATETIME2 en SQL Server) | `DateTime` (DATETIME) |
| Texto | `Unicode(n)` (NVARCHAR); `UnicodeText` para textos largos o JSON | `String(n)` (VARCHAR) |
| Llave | La numérica de la fuente si viene de ella; si la genera la base, `BigInteger` con `Identity()` | `Uuid` |
| Índice filtrado | `Index(..., mssql_where=text("..."))` | |
| Columna calculada | `Column(..., Computed("...", persisted=True))` | omitirla del modelo |

- Las restricciones e índices reciben nombre de la convención de `Base` (`PK_Tabla`, `IX_Tabla_columna`, `FK_...`). No les pongas `name=` salvo que la convención no
  aplique.
- Las tablas con auditoría de datos heredan de `AuditableBase`; las Fact y Dim analíticas, de `Base`.
- Un modelo vive en un `models.py` dentro de `modules/`: `env.py` los descubre ahí. Si el proyecto usa otro nombre (`tables.py`), agrégalo a
  `ARCHIVOS_MODELOS` en `database/migrations/env.py`.

### 3. Generar la revisión

**Detén el API antes de generar la revisión y no la vuelvas a levantar hasta terminar el paso 5.** Con `uvicorn --reload`, el archivo nuevo reinicia el API, que
aplica la revisión todavía vacía: la base queda marcada en ella sin su contenido y, al completarla, ya no se aplica. Si pasó, `python -m alembic downgrade -1` con
el API detenido y vuelve a verificar.

```bash
python -m alembic revision --autogenerate -m "agregar_columna_x_a_tabla_y"
python -m alembic heads                                          # debe quedar una sola cabeza: la nueva
```

**Las revisiones siempre se generan con `--autogenerate`**, nunca se escriben desde cero. Si el cambio es solo de datos (paso 6), Alembic genera la revisión vacía y
tú le agregas los datos.

- **No pongas id a mano.** Alembic lo genera y el archivo lleva la fecha delante (`20261008_3f2a9c1b7d4e_agregar_columna_x_a_tabla_y.py`): dos personas trabajando en
  paralelo nunca chocan de id.
- Alembic pone en `down_revision` la cabeza actual de tu rama. La cadena es **lineal**.

### 4. Revisar lo generado

Autogenerate es un borrador: Alembic no entiende la intención del cambio. Antes de aplicarla, revisa:

- **Renombres.** Alembic ve un renombre de columna o de tabla como retirar la vieja y agregar la nueva, y eso **borra los datos**. Reemplázalo por
  `op.alter_column("Tabla", "vieja", new_column_name="nueva")` o `op.rename_table("Vieja", "Nueva")`.
- **Columna con default retirada.** SQL Server le da al `DEFAULT` un nombre aleatorio y no deja retirar la columna mientras exista: usa
  `op.drop_column("Tabla", "columna", mssql_drop_default=True)`.
- **Columna `NOT NULL` agregada a una tabla con filas.** Necesita `server_default` o falla en los ambientes que ya tienen datos.
- **Lo que autogenerate no detecta** y hay que escribir en la revisión: restricciones `CHECK`, cambios en el default de una columna, cambios en la expresión de una
  columna calculada o en el filtro de un índice.
- **La revisión no importa código de la aplicación.** Si Alembic escribe un tipo de `common` o `modules`, cámbialo por el tipo de SQLAlchemy que lo implementa.
- **Limpieza.** Borra los comentarios `### commands auto generated ...`. El docstring es lo que registra el log al aplicarla: título corto, línea en blanco y el
  detalle de la decisión de esquema.

Lo propio de SQL Server o con datos va en T-SQL por lotes con `exec_driver_sql`:

```python
LOTES = (
    r"""
CREATE UNIQUE INDEX UX_Tabla_Clave ON dbo.Tabla (clave) WHERE eliminadaEn IS NULL;
""",
)


def upgrade() -> None:
    for lote in LOTES:
        op.get_bind().exec_driver_sql(lote)
```

- **Nunca `op.execute("...")` con texto que contenga `:palabra`** (JSON, horas): SQLAlchemy lo toma como parámetro. Usa `exec_driver_sql`.
- Sin `GO` ni variables `$(...)` de `sqlcmd`: cada lote es un elemento de `LOTES`. Los valores que dependen del ambiente van como parámetros `?`:
  `op.get_bind().exec_driver_sql(SQL, (settings.ALGUNA_VARIABLE,))`.
- Las revisiones pendientes corren en una sola transacción: si algo falla, no queda nada a medias.
- Corren dentro del arranque de la API. Un `ALTER COLUMN` que cambia el tipo o la nulabilidad, o un índice nuevo sobre una tabla grande ya llena, recorre todas sus
  filas: comprueba que cabe en el límite de arranque del contenedor (README de migraciones).

### 5. `downgrade()`

Autogenerate lo escribe; revísalo como el `upgrade()`, con el mismo cuidado en renombres y defaults. Debe dejar el esquema como estaba, en orden contrario:
índices antes que columnas, tablas hijas antes que las padres. Ningún despliegue lo ejecuta: sirve para deshacer una revisión en local o en los primeros ambientes.
Si un cambio no se puede deshacer sin perder datos (retirar una columna), el `downgrade()` la recrea vacía y lo dice en el docstring.

### 6. Datos iniciales

Solo para tablas de parámetros, configuración y catálogos que la aplicación necesita para funcionar. Los datos del negocio los carga el ETL, nunca una revisión.

- **Congelados en la revisión**: valores literales en el T-SQL. **No importes código de la aplicación** (fábricas, catálogos): si mañana cambia, una revisión vieja no
  debe cambiar lo que hace. La única excepción son los valores que dependen del ambiente, que se leen de `settings` y van como parámetros.
- Inserta solo lo que falta (`WHERE NOT EXISTS`), para no pisar lo que alguien ya cambió.
- Los repositorios **no** siembran: si una fila debe existir, la crea una revisión. Un repositorio que lee una fila obligatoria usa `.one()` y falla si no está.
- Corregir un valor inicial ya desplegado es una revisión nueva (`UPDATE ... WHERE <valor viejo>`), nunca editar la revisión que lo sembró.

### 7. Verificar

```bash
python -m alembic upgrade head                                   # aplica tu revisión
python -m alembic check                                          # sin diferencias entre los modelos y el esquema
python -m alembic downgrade -1                                   # tu revisión baja...
python -m alembic upgrade head                                   # ...y vuelve a subir
python -m alembic heads                                          # una sola cabeza
```

`alembic check` confirma que tablas, columnas, tipos, nulabilidad, índices y llaves del modelo coinciden con la base. Lo que autogenerate no detecta (paso 4)
tampoco lo detecta `check`: verifícalo en la base.

Para comprobar el arranque concurrente, vacía la base (`python -m alembic downgrade base`) y arranca la API con varios workers
(`python -m uvicorn main:app --workers 3`): el log muestra cada revisión **una sola vez** y los tres workers terminan de arrancar.

### 8. Si al integrar quedan dos cabezas

Pasa cuando otra persona fusionó una revisión mientras tú escribías la tuya: las dos cuelgan de la misma cabeza anterior y `alembic upgrade head` se niega a correr.
Antes de fusionar tu rama:

```bash
python -m alembic heads                                          # muestra las dos cabezas
```

Edita **una línea** de tu revisión: su `down_revision` pasa a ser el id de la revisión que entró primero. Vuelve a verificar (paso 7). No uses `alembic merge`: una
cadena lineal se lee y se revisa mejor.

---

## Nunca

- ❌ Escribir una revisión desde cero en vez de generarla con `--autogenerate`.
- ❌ Editar o borrar una revisión que ya se aplicó en algún ambiente: crea otra.
- ❌ Poner el id de la revisión a mano.
- ❌ `Base.metadata.create_all()` ni ningún cambio de esquema fuera de una revisión (ni scripts sueltos, ni `sqlcmd` a mano, ni el ETL creando tablas).
- ❌ Ejecutar las migraciones desde el pipeline: las aplica la API al arrancar.
- ❌ Cargar datos del negocio desde una revisión.
- ❌ Crear la base de datos desde una revisión.

## Checklist antes del PR

- [ ] Revisión generada y completada con el API detenido (sin `--reload` corriendo).
- [ ] Revisión generada con `--autogenerate` y revisada: renombres, defaults, `CHECK`, comentarios de Alembic borrados.
- [ ] Id generado por Alembic y una sola cabeza.
- [ ] `downgrade()` deja el esquema como estaba.
- [ ] Datos iniciales literales, solo de parámetros o configuración, y solo si faltan.
- [ ] `alembic check` sin diferencias y lo que no detecta, verificado en la base.
