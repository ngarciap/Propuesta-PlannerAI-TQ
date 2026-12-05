# Sistema de diseño del reporte

Ya está implementado en `assets/reporte.css`, `assets/conexiones.css`, `assets/reporte.js` y `assets/conexiones.js`; `armar_reporte.js` los incrusta. Lee esto solo si vas a **modificar** el aspecto o el comportamiento: son reglas de marca y contratos que otras piezas (indicadores, buscador, verificación) usan por nombre.

## Contenido

1. [Documento](#1-documento)
2. [Tipografía](#2-tipografía)
3. [Paleta (colores oficiales de marca)](#3-paleta-colores-oficiales-de-marca)
4. [Shell y logo](#4-shell-y-logo)
5. [Anatomía de bloques (clases contrato)](#5-anatomía-de-bloques-clases-contrato)
6. [Referencias cruzadas](#6-referencias-cruzadas)
7. [JavaScript: contratos](#7-javascript-contratos)
8. [Adaptable e impresión](#8-adaptable-e-impresión)

## 1. Documento

Un solo `.html` (`PRODUCT.html`): `<html lang="es">`, `<meta charset="UTF-8">`, viewport, `<title><Proyecto> — <subtítulo></title>`, CSS en `<style>`, JS al final del `<body>`. **Red permitida: solo Mermaid 10.9.1 desde jsdelivr con su huella SRI (`integrity` + `crossorigin="anonymous"`, constantes en `scripts/_comun.js`) inicializado con `securityLevel: 'strict'`, y la fuente Titillium Web de Google Fonts.** Un visor con CSP estricta solo acepta esa URL exacta con ese `integrity`: cambiar de versión exige actualizar URL y huella juntas. El MER (sección 10 de `PRODUCT.md`) se dibuja en SVG sin red. Sin conexión, el informe abre igual (fuente de respaldo; los diagramas Mermaid no se dibujan). Cero rutas absolutas del equipo, cero `file://`. El logo va incrustado como data URI. **Un único tema claro**: sin `data-theme`, sin botón de tema, sin `prefers-color-scheme`.

## 2. Tipografía

**Titillium Web** (Google Fonts, pesos 300/400/600/700/900) en todo el documento y dentro de los SVG. 300/400 prosa; 600/700 títulos y rótulos (`.field-label`, `<h3>`/`<h4>`); 600 en las cifras de `.stat-tile` (sin pesos extra gruesos). Texto secundario en gris de marca `--ink-secondary`, nunca negro puro. Nunca Arial, Helvetica ni la fuente del sistema como base.

**Contraste (WCAG AA: 4,5:1 texto normal, 3:1 gráficos y texto grande).** Algunos colores de marca no alcanzan ese contraste como texto y solo se usan como gráfico:

| Combinación | Contraste | Uso |
|---|---|---|
| Blanco sobre 293 C / 293 C sobre blanco | 8,5:1 | Barra lateral, títulos, enlaces, IDs |
| Gris `#6D6E71` sobre blanco | 5,1:1 | Texto secundario |
| Blanco sobre Cyan / Cyan sobre 293 C | 3,0:1 / 2,8:1 | Nunca con texto: el cian solo en rayas, bordes y barras |
| 362 C sobre blanco | 3,5:1 | Solo el ✓ de las matrices (gráfico) |
| 144 C · 583 C sobre blanco | 2,7:1 · 2,3:1 | Nunca con texto: solo bordes y puntos |

## 3. Paleta (colores oficiales de marca)

Solo estos colores (más los neutros de superficie ya definidos en `:root`: `#fcfcfb`, `#f9f9f7`, `#0b0b0b`, `#96958d`, `#e1e0d9`, `#c3c2b7`):

| Rol | Pantone | HTML | Uso |
|---|---|---|---|
| **Primario** | 293 C | `#0046AD` | Dominante: barra lateral, botones activos, títulos, enlaces, código del API |
| Secundario | Process Cyan C | `#009FDA` | Acentos, hover, barras de secciones, HTTP del frontend |
| Secundario | Blanco | `#FFFFFF` | Tarjetas y superficies, logo sobre la barra |
| Complementario | 583 C | `#A8B400` | Detalle pequeño |
| Complementario | 144 C | `#E98300` | RN, `warning`, sistemas externos |
| Complementario | Process Magenta C | `#D10074` | Entidades/tablas, tabla de otro módulo |
| Complementario | 362 C | `#3F9C35` | `good`, seguridad |
| Complementario | 7417 C | `#DC5034` | `serious`, lo que no hace |
| Complementario | 227 C | `#A90061` | `critical` |
| Gris de texto | Cool Gray 11 C | `#6D6E71` | Prosa secundaria |

- El primario predomina; los complementarios solo en detalles pequeños (bordes de 4 px, insignias, trazos), nunca como fondo de sección ni más de 2–3 en una misma pieza.
- La única transparencia permitida es una opacidad baja de **un** color oficial (primario o cian) para fondos de chip (`--tint-navy`, `--tint-cyan`).
- Degradados: evitarlos; si hace falta, solo lineal de dos paradas entre colores de la tabla y nunca como fondo grande.
- **Un color solo significa algo**: series y estados distinguen categorías reales, nada de arcoíris por posición.

## 4. Shell y logo

```
.app-shell
├── aside.sidebar#sidebar          256 px fija, fondo #0046AD
│   ├── a.brand                    span.brand-mark > img.brand-logo (40×40) + span.brand-text > <strong>proyecto</strong> + <span>subtítulo</span>
│   └── nav.side-nav               a.nav-link (Panel) + details.nav-group[open] por grupo (Transversal, Módulos, Soporte, Cierre) con .side-submenu para sus hijos
├── .sidebar-overlay
└── .main-area (margin-left 256 px)
    ├── header.topbar (sticky)     .hamburger · .search-box · fecha
    ├── .breadcrumb-bar            mismo padding lateral que .wrap
    └── main.wrap                  max-width 1180 px, padding 18px var(--gutter) 48px → section.page[data-page]
```

- **Logo obligatorio** arriba a la izquierda de la barra, según el **estándar de la barra lateral corporativa** ([logo.md](logo.md): 40×40 px a 16 px del borde y 20 px del tope, texto a su derecha, línea de 1 px debajo). Versión **blanca sin tarjeta** porque la barra es de color (`armar_reporte.js` elige la versión por la luminancia de `FONDO_BARRA`; con una barra clara usaría la versión a color). Prefiere el SVG.
- Márgenes: `--gutter` 40 px (16 px bajo 600 px) compartido por `.wrap` y `.breadcrumb-bar` para que breadcrumb y título queden alineados; 18 px entre breadcrumb y `<h2>`.
- Cada grupo del menú es un `details.nav-group` plegable con su ícono; el texto del grupo (14,5 px/600) es más grande que sus enlaces (13 px/400). Enlace activo: fondo blanco, texto primario. Los hijos van en `.side-submenu`, sangrados y con línea guía; `reporte.js` pone la clase `has-active` a la carpeta que contiene el enlace activo y el CSS la marca igual que a él (abierta o plegada).
- **Íconos** (`data-icon` en cada `svg.nav-icon` y `svg.group-icon`): el de cada módulo lo asigna `scripts/_iconos.js` por palabras clave del nombre (`assets/iconos-reglas.json` → `assets/iconos.json`), con respaldo determinista y monograma; `ajustes.json → iconos.<id>` lo fija. Reglas duras: ninguno repetido en la barra y ninguno genérico (`modulo`); `verificar-navegador.mjs` lo comprueba. Las claves de `_estructurales` en `iconos.json` (panel, grupos y páginas transversales) no se asignan a módulos.

**Clasificación y firma (obligatorias):** la marca corporativa «TECNOQUÍMICAS · TQ GRUPO» (`.marca-org`, constante `ORGANIZACION` de `armar_reporte.js`) y «Uso interno» bajo el nombre del sistema en la barra (`.uso-interno`) y en la barra superior (`.uso-interno-tag`); pie `footer.pie` con fecha de generación, commit corto, rama y fuentes. Grupos del menú, en este orden: Resumen ejecutivo · **Transversal** · **Módulos** (áreas de negocio) · **Soporte** (catálogo, guía, siglas) · Cierre.

## 5. Anatomía de bloques (clases contrato)

| Clase | Uso | Notas |
|---|---|---|
| `.func-card`, `.rn-card`, `.rnf-card`, `.lim-card`, `.ent-card` | Tarjetas colapsables por tipo (borde izquierdo 4 px por tipo) | **Los indicadores las cuentan por clase**: no las uses en páginas transversales |
| `.info-card` | Cualquier otra tarjeta colapsable | No suma a ningún indicador |
| `.field-label` | Rótulo de campo | El literal «Posibles criterios de aceptación» alimenta el indicador de criterios |
| `.req-card` en `.req-grid` | Requerimiento de negocio (no colapsable) | Vista resumen |
| `.exec-purpose`, `.exec-actores` + `.actor-chip`, `.dep-card`, `.exec-diagram` | Bloques de la vista resumen | |
| `.module-view-toggle` + `.mv-btn[data-view][data-view-target]`, `.module-view[data-view-panel]` | Conmutador Resumen / Técnica | Abre siempre en resumen |
| `article.modulo > .tab-group > h4` | Una pestaña por tipo (`autoTabify`) | Nunca una por tarjeta; máx. 6 |
| `.gherkin-box > .gherkin-line > .gherkin-kw` | Escenario Dado/Cuando/Entonces | Los tres pasos o ninguno |
| `.risk-callout`, `.alert-box`, `.notice-box`, `.warn-box`, `.nota-metodologica` | Avisos | |
| `.stat-tile [data-stat]`, `.mod-card[data-mc-target]`, `.heat-row[data-heat-target]` | Panel | Se calculan contando el DOM |
| `.ent-card[data-domain][data-search]`, `li.fk-out`, `li.idx-item`, `.rel-diagram-btn[data-rel]`, `tr.mig-row` | Modelo de datos | Indicadores `md-*` |
| `.pat-block#arq-patrones`, `table.pat-tabla`, `details.pat` (`.pat-arq` o `.pat-dis`, id `arq-pat-<id>`), `.pat-chip`, `.pat-conf` (`-ok` o `-pr`), `.pat-evid`, `.pat-nota` | Patrones de arquitectura y de diseño | El indicador «Patrones» cuenta `details.pat`; la búsqueda las indexa como ARQ |
| `.diagram-block`, `.svg-diagram`, `pre.mermaid` | Diagramas | `ensureDiagramControls` los envuelve en `.diagram-wrap` y agrega «Ampliar» |
| `.table-scroll` | Toda tabla | Desplazamiento horizontal propio. Paleta TQ: encabezado 293 C (`#0046AD`) en mayúsculas con filete cian, filas alternas `#F5F5F6`, bordes `#D9DADB`, texto gris de marca |
| `.prod-seccion#s<N>-…` | Una sección de `PRODUCT.md` dentro de su página (`_producto.js`) | `.badge-curado` en las secciones 7 y 8; el buscador las indexa como SOPORTE |
| `details.prod-det#api-…` | Desplegable de `PRODUCT.md` (`<details id>` en el `.md`), p. ej. el detalle de cada endpoint | El buscador lo indexa como API |
| `.pill.pill-rol-N`, `td.center.ok` / `td.center.no` + `.sr-only` | Rol y celdas de matriz ✓ / — (el texto oculto «Sí»/«No» lo pone el renderizador) | Nunca el significado solo por color |
| `.mer-block` > `svg.mer-svg` | MER de la sección 10 | Se dibuja sin red (`_mer.js`) |
| `.module-view .exec-diagram` | Flujo de cada módulo | Vista previa compacta: alto máximo 420 px con su proporción; el detalle se lee con «Ampliar» |
| `.ficha-banda` | Banda de datos del sistema arriba del Resumen ejecutivo | Fondo 293 C, texto blanco; «No consta» en cursiva |
| `.pill.pill-rol-N` (N = 1 a 8) | Rol con punto de color y borde del mismo color | Colores de la paleta, uno por rol |
| `.wid-badge`, `td.id-cell`, `.summary-right`, `td.grupo-celda` | ID de Work Item, celda de ID resaltada, meta a la derecha de un desplegable, celda de grupo unida (rowspan) | Ver estructura-informe.md, sección «Cómo se escribe el `.md`» |
| `.ficha-tabla`, `.tabla-resumen`, `tr.rn-row` / `ind-row` / `lim-row` | Vista técnica en tablas | Los indicadores del panel cuentan las filas |
| `.cap-sub` | Bloque de un PAN dentro de un área que no trae requerimientos propios | Vista resumen |

Las barras de secciones por módulo comunican la cantidad con el **ancho** (porcentaje del máximo) en un solo color (`--s1-blue`), nunca solo con el tono.

## 6. Referencias cruzadas

Anclas: `PAN-NN-Sk-<slug>`, `RN-NN-<slug>`, `IND-NN-<slug>`, `PAN-NN-NHk-<slug>`, `tabla-<slug>`, `arq-mod-<id>`, `page-<clave>`. Todo `a.chip[href^="#"]` debe tener destino (la verificación lo comprueba). El clic navega a la página, cambia a la vista técnica si hace falta, abre la pestaña y la tarjeta, y hace scroll suave.

## 7. JavaScript: contratos

`assets/reporte.js` (IIFE, arranca en `DOMContentLoaded`): `autoTabify` → `setupModuleViews` → `ensureDiagramControls` → modal → `computeDashboardStats` → `computeModeloDatosStats` → `setupModeloDatosExplorer` → `buildSearchIndex` → `navigateTo(hash || 'dashboard')`.

| Función | Responsabilidad |
|---|---|
| `navigateTo(key)` | Activa la página, marca el menú, breadcrumb, `renderMermaidIn` (render diferido), scroll arriba, `history.replaceState` |
| `renderMermaidIn(el)` | Dibuja solo los `pre.mermaid:not([data-rendered])` del contenedor |
| `showModuleView` / `setupModuleViews` | Conmuta vistas y dibuja los diagramas del panel revelado |
| `revealAndScrollTo(id)` | Navega, cambia de vista, abre pestaña, `details` y tarjeta; scroll |
| `buildSearchIndex` / `renderSearchResults` | Todo es buscable: páginas; secciones y subsecciones de `PRODUCT.md` (SOPORTE, SECCIÓN, p. ej. «9.3 Base de datos»); pantallas del catálogo (PANTALLA); endpoints (API); tarjetas y filas con id (FUNC/RN/RNF/LIM/SUP/TABLA/ARQ/INFO) y, al final, cada fila de las tablas de `PRODUCT.md` (DATO: variables, Variable Groups, roles…), que lleva a su subsección y abre la vista técnica si hace falta. Máx. 20 resultados |
| `countAcceptanceCriteria`, `computeDashboardStats`, `computeModeloDatosStats` | Indicadores desde el DOM |
| `ensureDiagramControls`, `openDiagramModal`, `clonarSvg`, `setDiagramZoom`, `applyDiagramTransform` | «Ampliar» con render bajo demanda, zoom 0,08–8, suelo legible 0,6, paneo, Esc |

**Regla del modal «Ampliar» (no romperla):** el modal muestra un *clon* del SVG, y el clon debe verse idéntico al original. Mermaid escribe el CSS de cada diagrama **dentro del SVG** con selectores `#<id-del-svg> .node rect {…}`; si el clon pierde ese `id` (p. ej. con `removeAttribute('id')` para «evitar duplicados») ninguna regla le aplica y el diagrama sale con formas negras, líneas sin trazo y rótulos sueltos. Por eso `clonarSvg` **nunca borra ids**: renombra el del SVG y los de sus elementos (marcadores, degradados, máscaras) con un sufijo único y reescribe, con el mismo mapa, el CSS embebido y cada referencia (`url(#…)`, `href`). Cualquier diagrama nuevo (Mermaid de otro tipo, SVG propio) hereda esto sin tocar nada; lo comprueba A12 de `verificar-navegador.mjs` en todos los diagramas. Si añades otro modo de ampliar o exportar un SVG, pasa por `clonarSvg`.
| `openTableRelDiagram(rel, título)` | Diagrama de relaciones de una tabla, Mermaid en memoria |

`window.__PAGES` = `{clave: {label, group}}`; `window.__reporte` expone `navigateTo`, `revealAndScrollTo`, `renderMermaidIn`, `openDiagramModal`. `localStorage` no se usa (en `file://` puede fallar).

## 8. Adaptable e impresión

Bajo 960 px la barra se oculta (hamburguesa + capa que la cierra al tocar fuera); bajo 600 px el margen lateral baja a 16 px. Diagramas y tablas se desplazan dentro de su recuadro; `.wrap` corta palabras largas (`overflow-wrap:anywhere`) para que **la página nunca tenga scroll horizontal**. `@media print` muestra todas las páginas y vistas, sin barra ni filtros; `beforeprint` despliega todos los `<details>` y dibuja todos los diagramas (sin eso el PDF pierde el catálogo y los detalles de API), y `afterprint` los repliega.
