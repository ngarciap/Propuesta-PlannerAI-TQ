---
name: generacion-video-explicativo
description: Genera los videos de entrenamiento de la aplicación — MP4 narrados con la voz de la casa, música suave, subtítulos, logo TQ, resaltado y zoom a cada sección — grabando la aplicación de verdad con Playwright, con el rol simulado y datos sintéticos, a partir de especificaciones/especificaciones.json y src/auth/roles.ts. Siempre un video general y uno por rol (o uno por rol y PAN si no cabe en 5 min); bajo pedido, el video de un proceso que cruza PAN y roles (p. ej. cargar el presupuesto y verlo en el tablero). Usar cuando se pida "video explicativo", "video de capacitación", "video de entrenamiento", "tutorial en video", "video por rol", "video del proceso", "grabar la aplicación", o cuando un PAN pasa a desa u operativo antes de liberar a producción. No usar para pruebas E2E (test-e2e-playwright), el manual de usuario (centro-ayuda) ni el informe de producto (documentacion-producto).
origen: TQ-UIReact-Template@4c6f393
---

# Video explicativo

Produce los **videos de entrenamiento** que se comparten con el Coordinador de Entrenamiento: qué hace la aplicación y cómo la usa cada
rol, mostrada en vivo. Es un entregable de cierre, junto al Centro de Ayuda (`centro-ayuda`) y el informe de producto
(`documentacion-producto`).

Este skill **no cambia la aplicación ni la especificación**: lee, graba y reporta. Si una pantalla no hace lo que dice su `PAN`, lo
reporta.

## Qué se genera

| Video | Cuándo | Contenido | Duración |
|---|---|---|---|
| `00-general` | Siempre | Qué es la aplicación, para quién y un recorrido breve por cada `PAN` | ≤ 6 min |
| `rol-<rol>` | Por cada rol con pantallas | Cada sección de cada `PAN` del rol, con sus acciones reales | ≤ 5 min |
| `rol-<rol>-pan-NN` | Si el rol no cabe en 5 min | Lo mismo, partido por `PAN` | ≤ 5 min c/u |
| `proceso-<id>` | Solo si se pide | Los pasos en orden, cada uno con su rol y su pantalla, con los datos de un paso visibles en el siguiente | ≤ 5 min |

## Reglas

1. **Solo datos sintéticos y solo `localhost`.** La aplicación se levanta sobre los datos de `scripts/datos_demo.py` que deja
   `scripts/entorno_demo.py`: en una carpeta temporal en FASE MOCK y en la base de pruebas desde DESA. Nunca con la base plana real,
   `insumos/`, Dev ni DESA. Ahí las acciones (filtrar, cargar, guardar) se ejecutan de verdad, y lo que carga un proceso sigue ahí para
   el rol de la escena siguiente.
2. **Aislamiento por rol.** Un video de rol muestra y narra solo los `PAN` de ese rol, grabados con su rol simulado. Un rol sin
   pantallas no lleva video: se reporta.
3. **Nada se inventa.** Solo se narra lo que dicen los `PAN` y `MOD` en `desa` u `operativo` (nunca `borrador`, `mock` ni `retirado`) o
   lo que se ve en pantalla. Sin fuente, se omite y se reporta.
4. **Nada de metainformación** en voz ni en pantalla: ni archivos, ni carpetas, ni otros videos, ni la skill ni cómo se hizo.
5. **Logo corporativo siempre** (`assets/logo-tq.png` y `logo-tq-blanco.png`): en los telones de intro y cierre y en la capa de cada
   escena, arriba a la izquierda, con el título de la pantalla.
6. **Voz Salomé → Emma**, ambas de Microsoft Edge. Otra voz solo si el usuario la pide.
7. **Cobertura completa.** Cada sección de los `PAN` del alcance tiene su escena; `verificar.py` lo exige.
8. **Ejecución autónoma.** No pide aprobación del plan, los guiones ni la voz; lo decide con la especificación y estas reglas y lo
   explica en el informe. Solo se detiene para pedir aprobación de **instalar dependencias** o si es imposible seguir.

Redacción, voz y estándar visual: [references/narracion-y-estilo.md](references/narracion-y-estilo.md). Formato del guion:
[references/guion.md](references/guion.md).

## Requisitos

- `especificaciones/especificaciones.json` al día (`python scripts/validar_especificaciones.py` con el `.venv` del API) y cada sección con su
  **Captura** (un `data-testid` con el contrato `data-estado`).
- Frontend instalado (`npm install` en `*.WEB`, con el Chromium de Playwright) y el `.venv` del API con `requirements-dev.txt`.
  `<Proyecto>.WEB/scripts/app-por-rol.mjs` levanta la aplicación por rol; lo comparte con `centro-ayuda`.
- Entorno aislado del skill en `temp/videos/.venv` con [scripts/requirements.txt](scripts/requirements.txt). **Instalarlo requiere
  aprobación del usuario**; nunca en el `.venv` del API ni en `package.json`:

  ```bash
  uv venv --python 3.12 temp/videos/.venv
  uv pip install --python temp/videos/.venv/bin/python -r .claude/skills/generacion-video-explicativo/scripts/requirements.txt
  ```

  `ffmpeg` no hace falta en el `PATH`: los scripts usan el de `imageio-ffmpeg`.
- Puertos 8017 y 4317 libres. Todo se ejecuta **desde la raíz del repositorio**. Trabajo y salidas en `temp/videos/` (git lo ignora).

Convención: `SK=.claude/skills/generacion-video-explicativo/scripts` · `PY=temp/videos/.venv/bin/python` (`Scripts/python.exe` en
Windows).

## Flujo

### 1. Plan y guiones base

```bash
node $SK/planificar.mjs
node $SK/planificar.mjs --proceso cargue-presupuesto --titulo "Del presupuesto al tablero" --pasos PAN-02-S1@ADMIN,PAN-01-S2@USER
```

Escribe `Recursos/Videos/guiones/plan.json` y un guion por video (se versionan). Un guion que ya existe **no se sobrescribe**: el script
lista en qué difiere de la especificación y tú aplicas las diferencias. Revisa los `AVISO`: roles sin pantallas, secciones sin
**Captura**, roles del `PAN` que no están en `roles.ts`.

### 2. Narración y acciones

En cada guion:
- escribe la `narracion` de cada escena desde sus `semillas`, con [references/narracion-y-estilo.md](references/narracion-y-estilo.md);
- convierte las `sugerencias` en `acciones` con los `data-testid` reales: búscalos en el código de la pantalla
  (`src/modules/<x>/pages/`);
- en un proceso, el texto de cada paso dice quién lo hace.

Si el usuario dictó un texto para alguna parte, va literal.

### 3. Voz

```bash
$PY $SK/voz.py Recursos/Videos/guiones/<video>.json
```

Sintetiza frase por frase con caché, deja la duración de cada escena y avisa si el video pasa su límite: entonces se parte (por `PAN` o
por sección), no se acorta la narración a ciegas.

### 4. Grabar

```bash
node $SK/grabar.mjs Recursos/Videos/guiones/<video>.json
```

Por cada rol, levanta API y frontend con ese rol simulado y la misma base sintética del video. En cada escena:
1. abre la ruta y espera la **Captura** sin `data-estado="cargando"` ni `aria-busy="true"`;
2. pone la capa con el logo y el título y resalta la sección;
3. hace un zoom breve y vuelve al plano completo;
4. ejecuta las `acciones`;
5. sostiene la escena lo que dura su voz.

Graba con el screencast de Chromium (JPEG al 92 %, 1920×1080) solo mientras la escena está lista: las cargas no quedan en el video. Una
escena que falla o termina con `data-estado="error"` queda marcada; corrige el guion y vuelve a grabar. Apaga los servidores al terminar.

### 5. Ensamblar

```bash
$PY $SK/ensamblar.py Recursos/Videos/guiones/<video>.json
```

Cuadros + voz de cada escena en su instante + música generada (`musica.py`, una vez) + subtítulos → `temp/videos/salida/<video>.mp4`
(H.264/AAC con pista de subtítulos) y `<video>.srt`.

### 6. Verificar y mirar

```bash
$PY $SK/verificar.py Recursos/Videos/guiones/<video>.json --fotogramas 4
```

Bloquea si:
- falta el MP4 o su pista de audio;
- el video pasa el límite de duración en más de un 10 %;
- una escena no se grabó o quedó en error;
- una sección del alcance no tiene escena;
- un video de rol muestra un `PAN` o una escena de otro rol;
- un `PAN` del guion no está en `desa` ni en `operativo`.

**Mira los fotogramas** de `temp/videos/<video>/revision/`. Deben mostrar:
- el logo y el título;
- el resaltado o el zoom;
- ninguna pantalla en blanco, en carga o con error;
- ningún dato que parezca real.

### 7. Informe en el chat

```markdown
Generé N videos en `temp/videos/salida/` para el Coordinador de Entrenamiento:
- `00-general.mp4` (2:10) — qué es la aplicación, para quién y su recorrido.
- `rol-administrador.mp4` (3:40) — <qué explica, en una línea>.
- `proceso-<id>.mp4` (…) — <solo si se pidió: los pasos y los roles que cruza>.

Cobertura: <secciones con escena / del alcance, por video>; omitidas con su motivo.
Decisiones: <plan por rol o por PAN y por qué, voz usada, escenas partidas, acciones elegidas>.
Hallazgos (no corregidos): <roles sin pantallas, secciones sin Captura, pantallas que no hacen lo que dice el PAN, diferencias de los guiones existentes>.
Pendiente: <solo si hay algo>.
```

Los MP4 no se versionan: se comparten. Los guiones sí, porque llevan la narración revisada. `temp/videos/` se puede borrar (salvo la
caché de voz, que ahorra llamadas al servicio).

## Cuándo regenerar

- Cuando un `PAN` pasa a `desa` u `operativo`, o cambia lo que ve el usuario en uno documentado.
- Al cambiar `roles.ts`.
- Antes de liberar a producción una versión con cambios visibles.

Se regraban solo los videos cuyo guion o pantallas cambiaron.

## Qué no hace

- No graba con datos reales ni contra servidores que no levantó.
- No hace clips verticales, modo celular, ilustraciones ni ensayos previos.
- No modifica la aplicación para que "salga bien": si una pantalla falla con los datos de demo, lo reporta.
