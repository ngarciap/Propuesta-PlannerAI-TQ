# Sección de arquitectura: diagramas generados del código

`diagramas_arquitectura.js` dibuja tres tipos de diagrama SVG (sin Mermaid, autocontenidos) a partir de `datos/arquitectura.json`; `armar_reporte.js` los pone en la página `arquitectura`. El agente no los dibuja: los corrige con `ajustes.json` (nombres, bloques, fusiones, sistemas externos; ver [extraccion-y-ajustes.md](extraccion-y-ajustes.md)) y, si quiere, agrega textos en `contenido.arquitectura`.

## 1. Diagrama general por capas (`#arq-general`)

De arriba abajo, cada capa solo con lo que tiene evidencia:

| Capa | Contenido |
|---|---|
| Usuarios | Roles de los PAN |
| Frontend | Marco y versión, piezas transversales detectadas (autenticación, cliente HTTP, navegación, estado, modo sin conexión, interfaz, lectura de códigos) y carpetas de pantallas con su número de archivos |
| Flecha | `HTTPS · JSON` (+ «token Bearer» si el frontend envía `Authorization`) |
| API | Marco, prefijo, routers, endpoints, servicios; **recorrido de cada petición** (límite de peticiones, cabeceras/CORS, middleware, autenticación, autorización, validación, manejo de errores, ciclo de vida con migraciones, documentación del API); **bloques con sus módulos** (endpoints y tablas de cada uno); piezas comunes y tareas en segundo plano |
| Datos | Motor y ORM, tablas de los modelos SQLAlchemy, relaciones, revisiones de Alembic, tablas por bloque |
| Columna derecha | **Seguridad** (dependencias de sesión y de rol por endpoint, endpoints públicos y con API key, proveedor de identidad), **Sistemas externos** (por cada flujo, qué viaja y cómo; ver [infraestructura-detalle.md](infraestructura-detalle.md)) y **Despliegue** (archivos por tipo) |

Clic en un módulo → abre su diagrama. Clic en un bloque → baja al diagrama de conexiones filtrado por ese bloque.

Justo debajo (`#arq-patrones`) va la sección de **patrones de arquitectura y de diseño** con evidencia ([arquitectura-patrones.md](arquitectura-patrones.md)): tabla resumen y una ficha plegable por patrón.

## 2. Todas las conexiones entre módulos (`#arq-conexiones`)

Bloques como recuadros con sus módulos dentro y los sistemas externos a la derecha. Cada flecha va **del que usa al usado**.

| Tipo | Trazo | Color |
|---|---|---|
| Código del API (importa de otro módulo) | continuo | primario `#0046AD` |
| Llamada HTTP del frontend | guiones largos | cian `#009FDA` |
| Tabla de otro módulo (clave foránea) | punteado | magenta `#D10074` (el color de las entidades) |
| Sistema externo | guiones | naranja `#E98300` |

- **Grosor** = 1,4 + log₂(1 + n) (máx. ≈5 px), con n = evidencias de la conexión.
- **Filtro plegable** (`.cxpanel`): 1) módulos y/o bloques (con buscador), 2) tipos, 3) alcance — *todas* (entran o salen de lo elegido), *solo entre sí*, *solo con el resto*. Combinables. **Estado inicial al abrir el archivo: solo está marcado el tipo «Código»** (si el sistema no tiene conexiones de ese tipo, el primer tipo que exista); los demás tipos quedan desmarcados pero disponibles, y el contador y el diagrama lo reflejan desde la carga. «Ver todos los tipos» marca todos; «Restablecer filtros» vuelve al estado inicial.
- **Clic en un módulo**: deja solo sus conexiones (los vecinos resaltados, el resto atenuado); con Mayús/Ctrl se suman módulos; **segundo clic** abre su diagrama de módulo. Clic en un bloque: solo sus conexiones. Clic en el fondo: limpia la selección.
- **Detalle al pasar el cursor** (o al tocar): tipo, origen → destino, cantidad y evidencia (nombres importados, tablas, endpoints, archivos). En las flechas de sistema externo, además, **Qué** viaja, **Cómo** y **Cuándo**.
- **Rótulos** de las flechas: se ocultan cuando hay más de 40 visibles (para no tapar) y aparecen al filtrar o seleccionar.
- **Ampliar**: modal con zoom (rueda o ±, 8 %–800 %), paneo (arrastrar) y la misma interacción. El diagrama ampliado se ve idéntico al original (el clon conserva sus estilos: ver la regla del modal en [sistema-diseno.md](sistema-diseno.md)).
- **Adaptable**: el diagrama tiene ancho mínimo y se desplaza dentro de su recuadro; la página nunca tiene scroll horizontal (verificado a 390 px).

### Trazado (por qué no cruza cajas)

1. Orden de bloques por afinidad (el más grande primero, luego el más conectado a los ya puestos) y empaquetado en filas de hasta ≈1900 px.
2. Dentro de cada bloque, los módulos se ordenan por afinidad y se asignan del **centro hacia afuera**: el más conectado queda al centro y sus vecinos alrededor (flechas más cortas).
3. Canales libres de 84 px entre columnas y 70 px entre filas (rejilla de 10 px = un carril por flecha).
4. Enrutador ortogonal A\* sobre la rejilla: las cajas y los títulos de bloque son obstáculos; penaliza giros, ir pegado a una caja y compartir carril (con tope, para que en canales saturados las flechas se agrupen en vez de dar rodeos). Se trazan primero las conexiones cortas.
5. Rótulos en el tramo más largo libre de cajas y de otros rótulos.
6. Control automático: `diagramas.json → checks` (flechas sin ruta, cruces sobre cajas) y `verificar-navegador.mjs` repite la prueba en el navegador con `data-pts` y `data-obs`. Ambos deben dar 0.

## 3. Un diagrama por módulo (`#arq-mod-<id>`)

Plegable por módulo, agrupados por bloque. Centro: **Frontend** (pantallas: ruta — componente), **API** (routers con base y endpoints, servicios, protección: dependencias de seguridad y públicos) y **Datos** (tablas propias y tablas de otros que usa), más **piezas comunes**. Izquierda: **Lo usan** (módulos y sistemas que solo entran). Derecha: **Usa a** (módulos y sistemas a los que llama, incluidos los de doble sentido). Las flechas se anclan en la capa que corresponde (HTTP saliente desde el frontend, tablas ajenas hacia Datos, el resto en el API), con sus rótulos visibles; los canales se ensanchan un carril por flecha y las cajas del centro crecen cuando reciben muchas flechas. Filtro por tipos y por vecinos; clic en un vecino resalta sus flechas y un segundo clic abre su diagrama.

## 4. Contrato del cliente (assets/conexiones.js)

`svg.cx[data-kind="general"|"mod"]` con `data-hide` (tipos ocultos), `data-sel` y `data-blk` (selección, separados por `|`), `data-scope` (`all|between|out`), `data-nbhide`, `data-pin`, `data-self` (módulo del diagrama) y `data-obs` (obstáculos para la verificación). Aristas `g.e.e-<tipo>[data-f][data-t][data-n][data-pts][data-tip]`; nodos `g.nd[data-id][data-goto]`; bloques `g.dom[data-block]`. En el diagrama general por capas: `g.nd-g[data-goto]` y `g.dom-g[data-goto-cx]`. `window.__CX.blocks` = módulo → bloque. Si cambias nombres de clases o atributos, cambia también `verificar-navegador.mjs`.
