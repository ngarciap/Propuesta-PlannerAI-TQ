# Logo corporativo (obligatorio)

El reporte **siempre** muestra el logo arriba a la izquierda de la barra lateral, incrustado como data URI (el HTML sigue siendo un solo archivo). Si falta, `armar_reporte.js` se detiene con el comando para regenerarlo: nunca se entrega un reporte sin logo.

## Archivos (en `assets/`)

| Archivo | Uso |
|---|---|
| `logo-tq-blanco.svg` | **El que usa el reporte**: la barra lateral es de color (primario), así que va la versión blanca, sin tarjeta ni recuadro detrás. Vector: nítido a cualquier tamaño |
| `logo-tq-blanco.png` | Respaldo raster de la versión blanca (alta resolución, fondo transparente) |
| `logo-tq.svg` / `logo-tq.png` | Versión a color, para fondos blancos o claros |

`armar_reporte.js` decide la versión por la luminancia del color de la barra (`FONDO_BARRA`, igual al de `.sidebar` en `assets/reporte.css`): oscura o de color → blanca; clara → a color. Prefiere el `.svg` y, si no existe, el `.png`. Se muestra en el bloque de marca del estándar de la barra lateral corporativa (abajo): 40×40 px, a la izquierda del nombre.

## Estándar de la barra lateral corporativa

Es la barra de **todos** los sistemas corporativos TQ. Medidas en px (clases de espaciado de 4 px por unidad). El reporte replica **exactamente** el ancho, el bloque de marca, la sangría con línea guía y el marcado de la carpeta activa, y `verificar-navegador.mjs` lo comprueba a 1440 y a 390 px (tolerancia 1,5 px); el tamaño de texto de los ítems es de referencia (el reporte usa 13–14,5 px por legibilidad en escritorio).

| Elemento | Medida |
|---|---|
| Ancho de la barra | 256 px (16 rem) |
| Bloque de marca | Fila (flex); relleno 20 px arriba y abajo, 16 px a los lados; 12 px de separación entre logo y texto; **línea de 1 px** debajo; sin margen inferior |
| Logo | Caja de **40×40 px**, sin deformar (el logo se ajusta dentro sin recortar), siempre en la misma posición: a 16 px del borde izquierdo y 20 px del tope, aunque el texto sea más alto |
| Texto de marca | A la derecha del logo, en una caja de al menos 40 px de alto con el texto centrado verticalmente respecto al logo: nombre del sistema 16 px / negrita / interlineado 1,25; subtítulo 14 px / seminegrita / interlineado 1,25. Nunca se coloca debajo del logo. Si es más largo y ocupa más de 40 px, crece hacia abajo sin mover el logo |
| Debajo de la marca | Buscador (si lo hay) con 12 px laterales, 12 px arriba, 8 px abajo y su línea de 1 px; después la navegación con 8 px de relleno |
| Ítem de navegación | Relleno 8×12 px, esquinas de 8 px, texto de 12 px, ícono de 16 px con 10 px de separación; 2 px entre ítems |
| Ítem activo | Fondo claro de marca, texto del color primario, seminegrita y borde izquierdo de 3 px |
| Carpeta (grupo) | Misma altura que un ítem, con el caret a la derecha; cabecera de sección en 10 px, negrita, mayúsculas y espaciado de letras amplio |
| Hijos de una carpeta | Sangrados 20 px respecto a la carpeta, con una **línea guía de 1 px** a su izquierda y 8 px de relleno después de la línea; 2 px entre hijos |
| Carpeta con un hijo activo | Se marca **igual que el ítem activo** (mismo fondo, color y peso), esté abierta o plegada |

Si cambia el color de la barra, el logo se elige por luminancia (arriba); las medidas no cambian.

## Regenerar el logo

El logo de TQ ya está generado en `assets/`: esto solo hace falta si cambia la marca. `scripts/generar_logo.py` usa Pillow y dibuja
con `scripts/rasterizar-svg.mjs`, que toma el Playwright de Node del frontend (Chromium, Edge o Chrome, el primero que abra;
`NAVEGADOR=msedge` fuerza uno).

Pillow va en un entorno aislado, `temp/logo/.venv`, nunca en el del API. **Crearlo requiere aprobación del usuario**. Desde la raíz del
repositorio:

```bash
uv venv --python 3.12 temp/logo/.venv
uv pip install --python temp/logo/.venv/bin/python -r .claude/skills/documentacion-producto/scripts/requirements-logo.txt
```

En Windows el intérprete es `temp/logo/.venv/Scripts/python.exe`. Desde la carpeta de la skill:

```bash
PY=../../../temp/logo/.venv/bin/python

# Desde el archivo vectorial (Illustrator guardado con compatibilidad PDF, o PDF)
$PY scripts/generar_logo.py --entrada <logo.ai|logo.pdf> --salida assets --nombre logo-tq --vista revision.png

# Logo PLANO de un solo color cuando el .ai trae sombras o brillos:
$PY scripts/generar_logo.py --entrada logo.ai --listar-capas --vista capas.png      # mira qué forma es cada capa
$PY scripts/generar_logo.py --entrada logo.ai --capas 4 --color "#RRGGBB" --salida assets --nombre logo-tq

# Desde un SVG o un PNG (el PNG de un solo color sobre blanco pierde el fondo; con varios colores y fondo opaco no hay versión blanca)
$PY scripts/generar_logo.py --entrada logo.svg --salida assets --nombre logo-tq
```

Salida: `logo-tq.png` (a color, transparente, recortado), `logo-tq-blanco.png` (misma silueta en blanco) y, desde `.ai/.pdf`, `logo-tq.svg` (con `--capas`, también `logo-tq-blanco.svg`). Abre la imagen de `--vista` para comprobar el resultado (a color sobre blanco y en blanco sobre azul). Si el PNG mide menos de 800 px de ancho, el script avisa: pide el archivo vectorial.

Para otra marca, genera los cuatro archivos con el mismo nombre base (`logo-tq*`) o cambia el nombre base en `logo()` de `armar_reporte.js`.
