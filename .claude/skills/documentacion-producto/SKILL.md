---
name: documentacion-producto
description: Genera el informe de producto de la aplicación derivándolo del repositorio — la especificación (especificaciones/especificaciones.json con MOD, PAN, IND, CV, RN e INT), la introspección del backend FastAPI (OpenAPI, dependencias de seguridad por endpoint, modelos SQLAlchemy) y el frontend React — no del usuario. Produce PRODUCT.md (fuente viva para Soporte) y PRODUCT.html autocontenido con la marca TQ - resumen ejecutivo, módulos por MOD con sus indicadores, arquitectura generada del código con patrones y conexiones, roles y matriz de acceso con la verdad de interfaz y servidor, integraciones y matriz de APIs con request y response, ambientes y frescura de los datos, MER, catálogo de pantallas y procesos con su Work Item de ADO, guía de Soporte y conclusiones. Usar cuando se pida "informe de producto", "reporte ejecutivo", "informe para soporte", "documentar la aplicación", "arquitectura del sistema", "qué rol necesita cada pantalla", "modelo entidad-relación", "matriz de APIs" o al entregar a Operaciones. No usar para el manual de usuario final (centro-ayuda), para escribir la especificación (especificacion-funcional), pruebas ni auditorías de seguridad.
origen: TQ-UIReact-Template@4c6f393
---

# Documentación de producto (PRODUCT)

Produce el **documento de referencia de la aplicación construida**: un directivo lo abre y entiende qué hace el sistema,
cómo está construido y qué riesgos carga; Soporte lo usa con un caso abierto para saber qué rol ve cada pantalla, qué
indicador muestra, qué Work Item de ADO la traza y qué devuelve cada endpoint. Es **descriptivo del sistema tal como está**,
nunca inventado.

> Este skill **no escribe código ni especificación**. Solo **lee** el repositorio y escribe en su carpeta de salida
> (`Recursos/Documentacion/Producto/` por defecto) y en las copias que declare `ajustes.json`. Si descubres que un `PAN` o
> un `IND` está mal, repórtalo: corregirlo es trabajo de `especificacion-funcional`.

**Skill hermano.** `centro-ayuda` hace el manual del **usuario final** (cómo leer un tablero, cómo hacer un proceso) desde
la misma especificación. Este informe es para **Soporte, Operaciones y directivos**: arquitectura, accesos, datos, APIs y
casos de soporte.

**Derivar, no preguntar.** Roles, pantallas, indicadores, matriz de acceso, Work Items, variables de entorno, ambientes,
modelo de datos y matriz de APIs ya están en el repo. Al usuario solo se le pide lo que el repo no sabe (nombre comercial,
alcance) y **su aprobación del inventario** (Fase 2). Las secciones 7 (Guía de Soporte) y 8 (Siglas) viven en bloques
`CURADO` y sobreviven a cada regeneración.

Reparto del trabajo:
- **Scripts (`scripts/`, deterministas):** leen la especificación, introspeccionan la aplicación FastAPI, recorren el
  frontend, deducen módulos, conexiones, patrones, infraestructura e integraciones, dibujan la arquitectura y el MER,
  arman `PRODUCT.html` y lo verifican.
- **Agente:** fija las áreas si el negocio agrupa distinto de los MOD, corrige la deducción en `ajustes.json`, redacta los
  textos de negocio en `contenido.json` y resuelve los vacíos de `PRODUCT.md`.

## Requisitos

- `especificaciones/especificaciones.json`. Si no existe, **detente** y pide generarlo desde la raíz del repositorio:
  `python scripts/validar_especificaciones.py`, con el `.venv` del API activado.
- El Python del API con sus dependencias (`<Proyecto>.API/.venv`): `extraer_api.py` importa `main.app` con
  `BE_USE_MOCK=BACK_MOCK` y `BE_AUTH_DISABLED=false`, sin base de datos. Otro intérprete: `--python <ruta>`. Si falta una
  dependencia, la extracción se detiene con el error: instálala en el entorno del API, nunca desde este skill.
- Node.js (biblioteca estándar).

## Ejecución

- **Un solo punto de parada: el inventario (Fase 2).** Fuera de él no preguntes: deduce del repositorio y decide con los
  criterios de esta skill; lo dudoso va a la nota metodológica. Excepción: si el usuario pide ir paso a paso.
- No instales paquetes. No narres el proceso; una frase al empezar si vas a tardar, el inventario, los bloqueos reales y la
  entrega.
- `<skill>` = `.claude/skills/documentacion-producto`; `<salida>` = `<repo>/Recursos/Documentacion/Producto` (o `--salida`).
  `<salida>/datos/`, `<salida>/verificacion/` y `PRODUCT.borrador.md` se regeneran y están en el `.gitignore`;
  `PRODUCT.md`, `PRODUCT.html`, `contenido.json` y `ajustes.json` se versionan.

## Flujo

```
- [ ] 0. Alcance                si ya existe <salida>/PRODUCT.md, léelo para conservar los bloques CURADO
- [ ] 1. Extraer                node <skill>/scripts/generar_reporte.js --repo <repo> [--salida <salida>] [--python <py>]
                                lee <salida>/datos/resumen.json (compacto) y references/fuentes-de-verdad.md
- [ ] 2. Inventario y vacíos    ── STOP: preséntalo y espera aprobación explícita del usuario ──
- [ ] 3. Ajustes y redacción    ajustes.json (áreas, nombres) · node <skill>/scripts/borrador_producto.js --salida <salida>
                                · resolver sus [SIN DATO EN REPO] · contenido.json (textos de negocio)
- [ ] 4. Armar                  node <skill>/scripts/generar_reporte.js --repo <repo> --solo-armar   (sin --solo-armar si cambió ajustes.json)
- [ ] 5. Verificar              node <skill>/scripts/verificar-informe.mjs <salida>/PRODUCT.html <salida>/PRODUCT.md
                                y node <skill>/scripts/verificar-navegador.mjs --html <salida>/PRODUCT.html
- [ ] 6. Reportar               la ruta completa de cada archivo generado + references/verificacion.md, sección «Entrega»
```

**Fase 1.** El paso 1 ya produce un informe completo: lo no redactado sale con texto de la especificación, marcado como
automático en `datos/armado.json`. En `resumen.json` mira `areas` (un área por MOD), `capacidades` (PAN con sus secciones),
`modelos` (IND), `integracionesSpec`, `arquitectura` (módulos, seguridad, datos), `fuentes`, `stack`, `infraestructura`,
`integraciones`, `patrones` y `avisos`. Solo entran los PAN en `mock`, `desa` u `operativo`.

**Lo que siempre genera:** página de inicio con la banda de datos del sistema (organización, proyecto, Area Path y Epic de
ADO, pantallas y procesos, fecha) y la ficha «Ficha técnica y trazabilidad ADO»; marca «TECNOQUÍMICAS · TQ GRUPO» y «Uso
interno»; una página por área (MOD) con vista resumen y vista técnica (secciones de cada PAN, tabla de **indicadores** con
definición, fórmula o regla externa, umbrales, cómo leerlo y sus CV, ficha del modelo, reglas y «lo que no hace»);
arquitectura con patrones y conexiones; modelo de datos con MER; matriz de APIs; guía de Soporte con **mínimo 10 casos**
reales de usuario y siglas con el glosario del negocio.

**ADO es opcional y de solo lectura.** Proyecto, Area Path y Epic salen de `especificaciones/README.md → ado`; los Work
Items de cada PAN, MOD, sección e IND, del `ado:` y de la línea **ADO** de la especificación. Si la sesión tiene el MCP de
Azure DevOps, puedes leer Team o Area Path de esos Work Items y anotarlos en `ajustes.json → ado` con `fuente` y
`ultimaLectura`. **Nunca** crear, editar ni vincular Work Items. Lo que no conste queda «No consta».
[fuentes-de-verdad.md, sección «Ficha ADO»](references/fuentes-de-verdad.md#2--ficha-ado).

**Fase 2 — inventario (STOP).** En una sola pasada:

```
Inventario de <sistema>
  N módulos de negocio (MOD: PAN que agrupa) · N PAN (tableros · procesos · configuración) · N secciones · N IND · N roles
  N tablas · N FK · N endpoints (N públicos · N con rol) · PAN con Feature de ADO: N de N
Vacíos detectados      [SIN DATO EN REPO: <qué falta> · <a quién preguntar>]
Advertencias           p. ej. claims con NombreProyecto · PAN sin código · PAN restringido con endpoints de solo sesión
```

**No escribas `PRODUCT.md` ni `contenido.json` antes de la aprobación.** Con la respuesta, fija las áreas y resuelve o
convierte cada vacío en una afirmación honesta (*"el servidor solo exige sesión"*).

**Fase 3 — en este orden:**
1. **Áreas de negocio**: por defecto, una por MOD. Si el negocio agrupa distinto, `ajustes.json → areas`
   ([extraccion-y-ajustes.md](references/extraccion-y-ajustes.md#áreas-de-negocio)).
2. **`PRODUCT.md`**: `borrador_producto.js` redacta lo que el repo ya sabe (secciones 2 ficha ADO, 3 roles y seguridad
   de fila, 4 matriz de acceso, 5 doble capa, 6 catálogo, 8 siglas y glosario, 9 ambientes y frescura, 10 MER, 11 APIs) y
   deja `[SIN DATO EN REPO: …]` en lo que exige criterio (secciones 1 y 7). Resuélvelos **solo con lo que consta** (cita el PAN, el
   IND, la INT o el archivo) o con una afirmación honesta: el verificador no deja entregar con uno abierto. Si ya existe
   `PRODUCT.md`, el borrador sale en `PRODUCT.borrador.md` y llevas al `.md` los bloques `AUTO` actualizados; los `CURADO`
   se copian **literalmente** y un `AUTO` editado a mano se reporta como `bloque_alterado`.
   Estructura: [estructura-informe.md](references/estructura-informe.md).
3. **`contenido.json`** ([contenido-json.md](references/contenido-json.md), [contenido-secciones.md](references/contenido-secciones.md)):
   por área `sintesis`, `proposito`, `actores`, `requerimientos` (Gherkin de tres pasos), `flujo`
   ([diagramas-mermaid.md](references/diagramas-mermaid.md)); `diagramas[]` con una secuencia por cada
   `resumen.json → secuencias.seleccionadas` (lee solo esas secciones con `scripts/consultar_spec.js --func`); páginas
   transversales con evidencia; `arquitectura.integraciones` y `arquitectura.patrones`; conclusiones. Lo que ya dice
   `PRODUCT.md` no se repite en `contenido.json`.

## Verificación en navegador

`verificar-informe.mjs` (estático: secretos, correos, marcadores, «Uso interno», red permitida y huella SRI de Mermaid,
anclas, pie, impresión, logo, bloques `AUTO`/`CURADO`) corre solo con Node. `verificar-navegador.mjs` corre esa misma
verificación y después el navegador (consola, logo, diagramas, «Ampliar», secuencias, infraestructura, patrones, 390 px),
con capturas en `<salida>/verificacion/`. Usa el Playwright de Node de la carpeta `*.WEB` del repositorio: con el
frontend instalado (`npm install` y `npx playwright install chromium` en `*.WEB`) corre siempre, sin nada más. El contexto
del navegador se abre con `ignoreHTTPSErrors` para que detrás del proxy corporativo Mermaid (CDN con SRI) cargue; el HTML
no cambia.

```bash
node <skill>/scripts/verificar-navegador.mjs --html <salida>/PRODUCT.html [--md <salida>/PRODUCT.md] [--capturas <carpeta>] [--paginas 0]
```

Si no abre ningún navegador, no afirmes que el informe funciona. **Con un fallo no se entrega.**

## Uso eficiente de tokens

- **Lee resúmenes, no fuentes**: `resumen.json` reemplaza abrir el código y la especificación; del resto de `datos/`
  consulta solo el dato puntual (`node -e` con filtro, o `consultar_spec.js --func/--rn/--ind/--cap`). Nunca leas el HTML
  generado ni `api.json` entero.
- **No reescribas lo que hace el script**: vistas técnicas, indicadores, modelo de datos, arquitectura, MER, menú,
  buscador y estilos salen solos. Redacta por áreas y rearma con `--solo-armar` (segundos).

## Scripts

| Script | Qué hace |
|---|---|
| `generar_reporte.js` | Orquesta extracción → diagramas → armado (`--solo-armar` para solo el HTML) |
| `extraer.js` | Fuentes, especificación, introspección del API, código, conexiones, secuencias, infraestructura, patrones, integraciones y áreas → `datos/*.json` + `resumen.json` |
| `extraer_api.py` | Con el Python del API: OpenAPI, endpoints con módulo y dependencias de seguridad, tablas de `Base.metadata` (columnas, FK, índices) y nombres de `Settings` → `datos/api.json` |
| `diagramas_arquitectura.js` | SVG del diagrama general por capas, de todas las conexiones y uno por módulo |
| `armar_reporte.js` | Arma `PRODUCT.html` (y sus copias) con datos, diagramas, `contenido.json`, `PRODUCT.md`, estilos, JS y logo; `--esqueleto` crea `contenido.json` por área |
| `borrador_producto.js` | Borrador de `PRODUCT.md` desde `datos/` (ficha ADO, roles, matriz de acceso, catálogo, ambientes, MER, APIs con request y response del OpenAPI) |
| `consultar_spec.js` | Imprime solo las secciones, RN, IND o PAN que pidas |
| `verificar-informe.mjs` · `verificar-navegador.mjs` | Verificación estática · estática + navegador |
| `generar_logo.py` · `rasterizar-svg.mjs` · `requirements-logo.txt` | Regenera el logo desde `.ai/.pdf/.svg/.png`, solo si cambia la marca, en su entorno `temp/logo/.venv` ([logo.md](references/logo.md)) |
| `_especificacion.js` · `_codigo.js` · `_areas.js` · `_producto.js` · `_mer.js` · `_*.js` | Adaptador de la especificación · arquitectura · áreas · lectura de `PRODUCT.md` · MER en SVG · bibliotecas |

Todos aceptan `--help` y terminan con un mensaje accionable si falta algo.

## Reglas críticas

**Nunca — cero invención (lo más importante de esta skill)**
- Escribir algo que no conste en el repositorio: cada afirmación (texto, cifra, rol, indicador, regla, endpoint, sigla,
  URL, responsable, caso de Soporte) se rastrea a un archivo concreto (especificación, código, pipeline, git). Si no consta,
  se escribe que no consta. Tampoco se inventan nubes, tipos de cómputo, responsables ni un ID de Work Item (lo que la
  especificación dice `pendiente`, el informe dice `pendiente`).
- Escribir un secreto o un detalle explotable (cadenas de conexión, claves, tokens, IPs), leer o citar `.env.local`, ni
  valores de ejemplo o por defecto en la matriz de APIs: solo nombres de variable (con 🔒), tipos y validaciones. Ningún
  correo ni nombre de empleado: se describe la regla, no las personas.
- Escribir fuera de la carpeta de salida y de `ajustes.json → salida.copias`.
- Presentar la matriz de acceso como control del servidor: el servidor controla el rol solo donde un endpoint tiene
  dependencia de rol (`exige_rol`); `RequireRol` y los `roles` del menú solo deciden qué se pinta.
- Sobrescribir un bloque `CURADO` ni un bloque `AUTO` editado a mano.
- Cargar por red algo distinto de Mermaid 10.9.1 con su huella SRI y la fuente Titillium Web; usar colores fuera de la
  paleta, otra tipografía, tema oscuro o un informe sin el logo arriba a la izquierda.
- Módulos con nombre de carpeta o sigla interna.
- Dejar una flecha de infraestructura o integración con etiqueta desnuda («HTTP»): siempre qué viaja + cómo (+ cuándo si
  consta).
- Listar un patrón sin evidencia en el código; sugerir mejoras sin un hallazgo real; páginas transversales con «No
  documentado» de relleno («no documentado» ≠ «no existe»).
- Entregar con el verificador en rojo, con texto automático pendiente sin decirlo o con un Gherkin incompleto.

**Siempre**
- Correr los scripts en cada ejecución (las fuentes cambian).
- Decir la verdad sobre los roles y advertir si los claims siguen con `NombreProyecto`.
- Marcar el documento «Uso interno» y firmarlo con fecha y commit; regenerar `.md` y `.html` juntos.
- Reportar como hallazgo lo que encuentres mal (PAN restringido sin control del servidor, endpoint sin PAN, PAN sin
  código), en vez de maquillarlo.

## Recursos

| Archivo | Cuándo leerlo |
|---|---|
| [references/fuentes-de-verdad.md](references/fuentes-de-verdad.md) | Fases 0–2: de dónde sale cada sección, ADO, matriz de acceso, MER, APIs |
| [references/estructura-informe.md](references/estructura-informe.md) | Fase 3: las once secciones, bloques `AUTO`/`CURADO`, cómo se escribe el `.md` |
| [references/extraccion-y-ajustes.md](references/extraccion-y-ajustes.md) | Fase 3: adaptador de la especificación, áreas, módulos, `ajustes.json` |
| [references/contenido-secciones.md](references/contenido-secciones.md) · [contenido-json.md](references/contenido-json.md) | Qué lleva cada página y el formato de `contenido.json` |
| [references/diagramas-mermaid.md](references/diagramas-mermaid.md) | Flujos, secuencias y estados en Mermaid |
| [references/arquitectura-diagramas.md](references/arquitectura-diagramas.md) · [arquitectura-patrones.md](references/arquitectura-patrones.md) · [infraestructura-detalle.md](references/infraestructura-detalle.md) | Diagramas, patrones con evidencia, ambientes e integraciones |
| [references/sistema-diseno.md](references/sistema-diseno.md) · [logo.md](references/logo.md) | Solo para tocar estilos, JS o el logo |
| [references/verificacion.md](references/verificacion.md) | Fases 5 y 6: comprobaciones y formato de la entrega |

## Integración con otros skills

```
especificacion-funcional ── validar_especificaciones.py ──► especificaciones/especificaciones.json
        ▼
documentacion-producto: extraer (+ extraer_api.py) → inventario ── STOP ── → PRODUCT.md + contenido.json → armar → verificar
        ├──► <salida>/PRODUCT.md     (fuente viva, se revisa en PR)
        └──► <salida>/PRODUCT.html   (entregable para Soporte y Operaciones)
centro-ayuda ── misma especificación ──► manual por rol para el usuario final
Control de acceso roto → tq-ciber-audit-projectia · PAN o IND mal escrito → especificacion-funcional
```

## Limitaciones

- **No verifica los IDs contra Azure DevOps**: copia los de la especificación.
- **No sabe qué le duele a Soporte**: las secciones 7 y 8 son una semilla; su valor aparece cuando el equipo las corrige (`CURADO`).
- **Depende de poder importar la aplicación**: sin las dependencias del API no hay MER ni matriz de APIs. Lo que se arma en
  tiempo de ejecución sin quedar en `app.routes` o en `Base.metadata` no aparece.
- Sin conexión, los diagramas Mermaid no se dibujan (el MER sí: es SVG incrustado).
