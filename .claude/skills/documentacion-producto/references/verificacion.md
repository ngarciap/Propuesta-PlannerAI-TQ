# Verificación antes de entregar

No entregues hasta comprobar cada punto. La mayoría los comprueba `verificar-navegador.mjs` (una sola sesión de navegador, capturas a 1440 y 390 px); el resto es lectura tuya del HTML o de las capturas. **Mira las capturas**: un script verde no detecta un diagrama descentrado ni un texto mal escrito.

```bash
node scripts/verificar-informe.mjs <salida>/PRODUCT.html <salida>/PRODUCT.md     # estático, solo Node
node scripts/verificar-navegador.mjs --html <salida>/PRODUCT.html              # estático + navegador; capturas y verificacion.json en <salida>/verificacion/
```

`verificar-navegador.mjs` usa el Playwright de Node de la carpeta `*.WEB` (ver SKILL.md, sección «Verificación en navegador»).
Si falta, instálalo en `*.WEB` (`npm install` y `npx playwright install chromium`); si aun así no corre, di en la entrega que la verificación del navegador no se hizo.

Si Mermaid no carga (sin conexión al CDN) el script lo avisa y no puede verificar esos diagramas: dilo en la entrega. Si no abre ningún navegador, no afirmes que el informe funciona. **Con un fallo no se entrega.**

## Estático (`verificar-informe.mjs`, lo corre `verificar-navegador.mjs` antes del navegador)

| # | Comprobación | Bloquea |
|---|---|---|
| E1 | Secretos (contraseñas, tokens, cadenas de conexión, claves privadas) en el `.html` y el `.md` | Sí |
| E2 | Correos electrónicos (salvo direcciones genéricas de ejemplo) | Sí |
| E3 | Marcadores sin resolver: `[SIN DATO EN REPO:`, `[NEEDS CLARIFICATION`, `{{…}}`, `TODO:`, `FIXME` | Sí |
| E4 | La marca «Uso interno» en los dos archivos | Sí |
| E5 | Red: solo Mermaid 10.9.1 **con su `integrity` exacto y `crossorigin="anonymous"`** y la fuente Titillium Web; `securityLevel` de Mermaid en `'strict'` | Sí |
| E6 | Anclas internas con destino (ids del documento o páginas de `window.__PAGES`) | Sí |
| E7 | Pie con fecha de generación; `@media print` que despliega los `<details>`; logo incrustado como data URI | Sí |
| E8 | Bloques `AUTO`/`CURADO` del `.md` abiertos y cerrados en pares | Sí |
| E9 | Tablas sin `thead`, `scope` o recuadro con scroll; colores fuera de la paleta; falta `lang` o `viewport` | Aviso |

Estas reglas nacen de defectos reales de informes entregados: el PDF perdía el catálogo (los `<details>` cerrados no se imprimían), tablas sin `scope` ilegibles con lector de pantalla, tablas que desbordaban en el celular y anclas rotas en el menú.

## Automático (`verificar-navegador.mjs`)

| # | Comprobación |
|---|---|
| A1 | Sin errores de consola ni de página; ninguna petición de red fuera del CDN de Mermaid y Google Fonts; aviso si hay más de 12 módulos de negocio |
| A2 | Logo según el estándar de la barra lateral corporativa ([logo.md](logo.md)): 40×40 px a 16 px del borde y 20 px del tope, 12 px al texto, texto centrado con él, línea de 1 px debajo, barra de 256 px; incrustado como data URI; a 1440 y a 390 px |
| A3 | Cada página: todos los `pre.mermaid` dibujados, ninguno con «Syntax error», sin scroll horizontal a 1440 px |
| A4 | Arquitectura: diagrama general, de conexiones y uno por módulo; **0 flechas cruzando cajas** |
| A4b | El diagrama de conexiones abre (página limpia) con solo el tipo «Código» marcado, los demás desmarcados pero disponibles, solo conexiones de ese tipo visibles y el contador coherente; «Restablecer filtros» vuelve a ese estado |
| A5 | Clic en el módulo más conectado deja solo sus conexiones; filtro por tipo oculta ese tipo; bloque + «solo entre sí» no deja conexiones de fuera; el detalle al pasar el cursor aparece; «Ampliar» abre el modal |
| A6 | Cero anclas rotas en los chips; el buscador devuelve resultados |
| A8 | Secuencias: exactamente mín(candidatas, 10) diagramas de secuencia (`datos/resumen.json`), ninguno de más, todos dibujados |
| A9 | Infraestructura: con datos suficientes (`resumen.json → infraestructura`) la página tiene su diagrama dibujado; sin ellos, el aviso de por qué se omite |
| A10 | Barra lateral: ítems de cada carpeta sangrados con línea guía; la carpeta que contiene la sección activa marcada igual que el ítem (abierta y plegada, una sola); un ícono distinto por ítem (por nombre y por forma) y ninguno genérico |
| A11 | Sin rastro del diagrama «Dependencias entre módulos funcionales» (ni ancla `diag-dependencias`) |
| A13 | Patrones: una ficha con evidencia y explicación por cada patrón de `datos/patrones.json` (y una fila en la tabla), ninguno de más |
| A14 | Detalle de infraestructura ([infraestructura-detalle.md](infraestructura-detalle.md)): ninguna flecha con menos de 4 palabras (nada de «HTTP» o «despliega» a secas); toda flecha con «Qué» lleva «Cómo»; al menos tantas flechas con «Qué» y «Cómo» como flujos en `datos/integraciones.json`; un recuadro por ambiente de `resumen.json → infraestructura.ambientesDetalle` y el entorno visible si los pipelines lo declaran |
| A12 | **«Ampliar» no altera ningún diagrama**: en cada página se abre el modal de *todos* los diagramas dibujados (Mermaid y SVG propios) y se compara el estilo calculado (relleno, trazo, grosor, color, tipografía) de cada forma y texto con el del original; además, ninguna referencia `url(#…)` sin destino dentro del clon y ningún `id` repetido con el original. Falla con «pierde el aspecto en Ampliar» |
| A7 | A 390 px (celular): sin scroll horizontal en panel, un módulo, arquitectura, modelo de datos, flujos, usuarios y roles, catálogo y conclusiones; el menú lateral abre con el logo |

`generar_reporte.js` además imprime: flechas sin ruta y cruces (deben ser 0), referencias sin destino, módulos con texto automático y posibles secretos.

## Manual (lee el HTML o `datos/armado.json`)

**Módulos y `PRODUCT.md`**

- [ ] Los módulos son **áreas de negocio** con nombre de negocio (`datos/armado.json → areas`): ninguno con nombre de carpeta o sigla interna; orientación 4 a 10 para un sistema mediano.
- [ ] El inventario de la Fase 2 fue aprobado por el usuario.
- [ ] Las once secciones de `PRODUCT.md`, en orden y con sus marcadores `AUTO`/`CURADO` (`datos/armado.json → producto.secciones`).
- [ ] Cobertura del 100 % de los PAN en `mock`, `desa` u `operativo` en el catálogo (sección 6), con los IND de cada MOD.
- [ ] Todas las tablas de `Base.metadata` en el MER (sección 10) y todos los endpoints implementados en la matriz de APIs (sección 11), con request y response; **sin valores de ejemplo**, solo tipos y validaciones.
- [ ] Ningún ID de Work Item inventado: lo que la especificación dice `pendiente`, el informe dice `pendiente`.
- [ ] La sección 5 dice la verdad sobre los roles (qué exige el backend y qué solo la interfaz) y la matriz de la sección 4 lleva su advertencia de que refleja visibilidad de interfaz.
- [ ] Ningún valor de credencial (solo nombres de variable, con 🔒 y el canal autorizado); ningún correo ni nombre de empleado.
- [ ] Los bloques `CURADO` de la versión anterior sobrevivieron intactos; un bloque `AUTO` editado a mano se reportó como `bloque_alterado`.

**Contenido del informe**

- [ ] **Ningún dato inventado**: cada PAN, sección, IND, CV, RN, CA, tabla, rol, integración y cifra rastreable a una fuente; ambigüedades en notas metodológicas.
- [ ] **Sin texto automático pendiente**: `datos/armado.json → automatico.modulos` vacío (o justificado en la entrega) — cada módulo tiene propósito, actores, requerimientos, dependencias y flujo redactados.
- [ ] Vista resumen sin archivos, endpoints, tablas ni códigos fuera de los chips; vista técnica con nota metodológica y pestañas por tipo (máx. 6).
- [ ] Todo Gherkin con Dado, Cuando y Entonces.
- [ ] Español correcto en al menos una tarjeta de requerimiento por módulo (verbos conjugados, sin dobles espacios ni paréntesis vacíos).
- [ ] Sin anotaciones de historial ni ruido de proceso (p. ej. el límite de 15 secuencias cuando hay menos).
- [ ] Flujos de módulo: máx. 3 hijos por nodo, hojas con desenlace concreto (el armado avisa los que no cumplen).
- [ ] Secuencias: exactamente las de `resumen.json → secuencias.seleccionadas` (mín(candidatas, 10)), cada una con sus participantes y ramas reales leídos de sus secciones (`consultar_spec.js --func`).
- [ ] Conclusiones: cada sugerencia enlaza con chip al hallazgo del que nace; nada genérico; «documentar X» cuando solo falta evidencia.
- [ ] Páginas transversales solo con evidencia; campos sin evidencia omitidos (nunca «No documentado» de relleno); Operación con `ops-sin-doc` si alguna dimensión no tiene evidencia («no documentado» ≠ «no existe»).
- [ ] **Cero secretos ni detalle explotable** (cadenas de conexión, claves, tokens, IPs, rutas sin protección, versiones vulnerables). El armado busca patrones comunes, pero revisa Infraestructura y Operación.
- [ ] Repositorio: el enlace coincide con `git remote get-url origin` (en HTTPS, sin credenciales) o no hay tarjeta si no hay remoto.
- [ ] Arquitectura: nombres de módulos, bloques y sistemas externos legibles (corrígelos con `ajustes.json` si salieron técnicos o genéricos); la nota metodológica explica las heurísticas.
- [ ] Capturas revisadas: logo nítido; diagramas centrados, sin cajas superpuestas ni texto cortado; modal con fondo opaco; diseño correcto a 390 px. **Abre tú «Ampliar» en un diagrama Mermaid de cada tipo que haya (flujo, secuencia, estados, relaciones) y compáralo con el original**: cajas con color y borde, líneas con trazo, flechas y rótulos junto a su línea. Un modal con rectángulos negros o sin líneas es un defecto, aunque el script no lo marque.

## Entrega (mensaje final, corto)

**Primero, dónde quedó**: la ruta completa de `PRODUCT.html`, de `PRODUCT.md` y de cada copia de `ajustes.salida.copias` (obligatorio en toda entrega, también si algo falló), con el tamaño del HTML; módulos de negocio con las capabilities que agrupa cada uno; vacíos que quedaron como afirmación honesta, advertencias estructurales y `bloque_alterado` si hubo; si el modo fue degradado (sin specs), ofrecer la ingeniería inversa — ofrecer, no ejecutar; cifras (módulos funcionales y de código, FUNC, RN, RNF, criterios, tablas, conexiones por tipo, diagramas; secuencias candidatas y generadas; si hubo datos suficientes para el diagrama de infraestructura); qué verificaste tú (y las capturas que miraste); qué quedó automático o sin verificar; si la salida quedó dentro del repositorio, qué carpeta es (`datos/` y `verificacion/` son intermedias).
