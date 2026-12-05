---
name: centro-ayuda
description: Genera el Centro de Ayuda de la aplicación — el manual de usuario por rol, con cada pantalla y proceso que ese rol ve, cómo leer sus indicadores, cómo usar los filtros, qué hacer ante cada mensaje y capturas tomadas con Playwright sobre datos sintéticos y con el rol simulado — derivándolo de especificaciones/especificaciones.json, src/auth/roles.ts y menuItems.tsx. Produce <Proyecto>.WEB/public/Centro-Ayuda.html, un HTML autocontenido con la identidad TQ y sin JavaScript, que abre el botón "?" del Header en la sección del rol del usuario. Usar cuando se pida "manual de usuario", "centro de ayuda", "ayuda para los usuarios", "guía por rol", "actualizar la ayuda", o cuando un PAN pasa a desa u operativo o cambia lo que ve el usuario. No usar para la documentación técnica de Soporte (documentacion-producto) ni para pruebas E2E (test-e2e-playwright).
origen: TQ-UIReact-Template@4c6f393
---

# Centro de Ayuda

Produce el **manual de usuario**: qué puede hacer cada rol y cómo, pantalla por pantalla y con capturas. Lo abre el botón **?** del
Header, en una pestaña nueva y ya en la sección del rol del usuario (`urlCentroAyuda` en `src/shared/utils/centroAyuda.ts`).

Este skill **no cambia la aplicación ni la especificación**. Lee la especificación, captura pantallas con datos sintéticos y escribe
`public/Centro-Ayuda.html`. Si una pantalla no hace lo que dice su `PAN`, lo reporta: corregirlo es trabajo de la especificación o del
código.

## Principios

1. **Derivar, no preguntar.** Todo sale de lo ya escrito:

   | Qué | De dónde |
   |---|---|
   | Qué ve cada rol | Los `roles` de cada `PAN` y los `roles` de `menuItems.tsx` |
   | Qué hace cada pantalla | Sus secciones: Qué ve, Qué puede hacer, Filtros, Si falla |
   | Cómo leer cada indicador | Su `IND`: definición, cómo leerlo, umbrales |
   | Hasta qué fecha llegan los datos | El origen y la frecuencia del `MOD` |
   | Glosario | El de `especificaciones/README.md` |

2. **Solo datos sintéticos.** Las capturas salen de los datos de `scripts/datos_demo.py`, que `scripts/entorno_demo.py` deja en una
   carpeta temporal (MOCK) o en la base de pruebas (desde DESA), y, donde haga falta, de respuestas interceptadas con insumos
   sintéticos. Nunca de la base plana real, de Dev ni de DESA: el manual se publica sin login.
3. **Sin JavaScript.** La navegación entre roles y pantallas es solo CSS (`:target`).
4. **Un solo archivo.** Logo y capturas van incrustados (`data:`). Con unas 20 capturas en JPEG al 70 %, el archivo queda entre 2 y 4 MB.
5. **Cada pantalla se describe una vez**, aunque la tengan varios roles. Lo que cambia según el rol va en una nota.
6. **Lenguaje de usuario.** Sin IDs (`PAN-01`, `RN-03`), sin "endpoint" ni "modal": ver
   [references/redaccion-manual.md](references/redaccion-manual.md).

## Requisitos previos

- `scripts/validar_especificaciones.py` sin errores: deja `especificaciones/especificaciones.json`. Se documentan los `PAN` en `desa` u
  `operativo`.
- `scripts/datos_demo.py` ya refleja el `MOD` (`AGENTS.md`, «Datos de demostración»): en FASE MOCK con `generar` y desde DESA con
  `TABLAS` y `filas`. Desde DESA hace falta el `.env.local` del API con el servidor SQL Server, donde se crea la base de pruebas.
- Un proceso se muestra haciéndolo de verdad: la acción `subir` carga su archivo sintético de `tests/e2e/datos/`. Solo lo que no se
  puede provocar con esos datos se intercepta con un `ApiResponse` sintético armado con el **Insumo** de sus `CA`.
- Cada sección del `PAN` tiene su contenedor con el `data-testid` de su **Captura** y el contrato `data-estado` (`viz-echarts`).
- Frontend instalado (`npm install`) y el navegador de Playwright (`npx playwright install chromium`). Python del API con
  `requirements-dev.txt`.
- Los scripts se ejecutan **desde `<Proyecto>.WEB`**. Los archivos de trabajo van en `temp/centro-ayuda/`, que git ignora.

## Flujo

### 1. Inventario por rol · GATE

De `especificaciones.json`, `roles.ts` y `menuItems.tsx` arma la tabla **rol → menú → pantalla → secciones**:
- el rol, con su ancla (`anclaRol`: `rol-` + último segmento del nombre en kebab-case);
- el camino en el menú;
- el `PAN` y su tipo;
- sus secciones con su `Captura`;
- los `IND` que muestra.

Señala los vacíos:
- un `PAN` sin ruta en el menú;
- un rol sin pantallas;
- una sección sin **Captura**;
- un `IND` sin «cómo leerlo».

**Detente hasta que el usuario apruebe el inventario.**

### 2. Guion de capturas

`temp/centro-ayuda/guion.json`, con el formato de la cabecera de [scripts/capturar-pantallas.mjs](scripts/capturar-pantallas.mjs):
- Una captura por sección del `PAN`, con `esperar` y `recorte` en su **Captura**. En procesos, además, una por paso que el usuario
  necesita ver: el archivo elegido, el resumen, el mensaje de un rechazo de "Si falla".
- `rol`: la clave de `ROLES` (`ADMIN`, `USER`…). Una pantalla compartida se captura con el rol que ve más; si otro rol ve algo
  distinto, una captura adicional con ese rol.
- `resaltar`: el `data-testid` que el paso explica.
- `interceptar`: solo para lo que en `BACK_MOCK` no responde.
- `id`: `pan<NN>-<seccion>` o `pan<NN>-<rol>-<seccion>`, en minúsculas y con guiones.

### 3. Capturar y revisar

```bash
cd <Proyecto>.WEB
node ../.claude/skills/centro-ayuda/scripts/capturar-pantallas.mjs ../temp/centro-ayuda/guion.json
```

Por cada rol, el script hace esto:
1. levanta su propio backend en `BACK_MOCK` (puerto 8017) y su frontend (puerto 4317), con la autenticación desactivada y ese rol
   simulado;
2. genera los datos de demo en `temp/` y espera a que ningún visual diga `data-estado="cargando"`;
3. captura y apaga los servidores.

No usa los servidores de desarrollo ni toca `.env` ni la base plana del desarrollador.

**Mira cada imagen** antes de seguir. Debe mostrar:
- la pantalla y el rol correctos;
- el resaltado visible;
- ningún error;
- ningún dato que parezca real: nombres de personas, NIT, correos.

Corrige el guion y vuelve a capturar lo que falle.

### 4. Redactar y ensamblar

1. Copia [assets/plantilla-centro-ayuda.html](assets/plantilla-centro-ayuda.html) sobre `public/Centro-Ayuda.html` y llénala según sus
   comentarios:
   - `{{APP_NOMBRE}}` y `{{FECHA}}`;
   - un enlace y una tarjeta por rol, en el orden de `ROLES`;
   - una `<section class="rol" id="rol-…">` por rol, que enlaza sus pantallas;
   - un `<article class="pantalla" id="pan-NN" data-pan="PAN-NN" data-roles="…">` por `PAN`, con `data-roles` igual a los roles del
     `PAN`;
   - los anexos `#datos` (por cada `MOD`) y `#glosario`;
   - las imágenes con `{{IMG:<id>}}`. **Nunca pegues base64 a mano.**
2. Redacta según [references/redaccion-manual.md](references/redaccion-manual.md).
3. Incrusta logo y capturas:

   ```bash
   node ../.claude/skills/centro-ayuda/scripts/incrustar-recursos.mjs public/Centro-Ayuda.html ../temp/centro-ayuda/capturas
   ```

### 5. Verificar

```bash
node ../.claude/skills/centro-ayuda/scripts/verificar-centro-ayuda.mjs public/Centro-Ayuda.html
```

Debe terminar en verde. Bloquea si hay:
- JavaScript o recursos por red;
- marcadores sin sustituir o imágenes sin `alt`;
- un rol de `ROLES` sin sección, o enlaces sin destino;
- pantallas y roles que no coinciden;
- un `PAN` en `desa` u `operativo` sin su pantalla, o con roles distintos;
- más de 15 MB.

Después, ábrelo con la aplicación corriendo (botón **?**) y recorre cada rol. `tests/e2e/centro-ayuda.spec.ts` comprueba que el botón lo
abra en la sección del rol.

### 6. Reportar

Resume:
- roles y pantallas cubiertas;
- número de capturas y peso;
- vacíos encontrados;
- lo que quedó pendiente.

`temp/centro-ayuda/` se puede borrar. `public/Centro-Ayuda.html` se versiona, porque se publica con la aplicación.

## Cuándo regenerar

- Cuando un `PAN` pasa a `desa` u `operativo`, o cambia uno que ya está documentado.
- Al cambiar `roles.ts` o `menuItems.tsx`.
- Antes de promover a producción si la versión trae cambios visibles.

Al regenerar, se conserva la redacción de las pantallas que no cambiaron (compara por `data-pan`).

## Qué no hace

- No captura con datos reales ni contra servidores que no levantó.
- No escribe JavaScript en el manual, ni archivos fuera de `public/Centro-Ayuda.html` y `temp/centro-ayuda/`.
- No modifica la aplicación para que "salga bien" en la captura: si una pantalla falla con los datos de demo, lo reporta.
- No documenta `PAN` en `borrador` ni en `mock`.
