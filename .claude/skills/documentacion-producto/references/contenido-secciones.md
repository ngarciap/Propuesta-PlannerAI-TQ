# Contenido de cada página del informe

Qué lleva cada página de `PRODUCT.html`, de dónde sale y qué está prohibido. Los scripts arman la estructura, las vistas técnicas, los conteos y la arquitectura; el agente redacta en `contenido.json` (formato en [contenido-json.md](contenido-json.md)) lo que exige criterio de negocio y en `PRODUCT.md` las once secciones para Soporte ([estructura-informe.md](estructura-informe.md)); el armado inserta cada sección del `.md` en su página (tabla de la sección 2).

## Contenido

1. [Principios](#1-principios)
2. [Páginas y condiciones](#2-páginas-y-condiciones)
3. [Resumen ejecutivo](#3-resumen-ejecutivo)
4. [Página de módulo (dos vistas)](#4-página-de-módulo-dos-vistas)
5. [Arquitectura del sistema](#5-arquitectura-del-sistema)
6. [Flujos de punta a punta](#6-flujos-de-punta-a-punta)
7. [Usuarios, roles y permisos](#7-usuarios-roles-y-permisos)
8. [Integraciones y APIs](#8-integraciones-y-apis)
9. [Infraestructura, datos y tecnología](#9-infraestructura-datos-y-tecnología)
10. [Operación, seguridad y continuidad](#10-operación-seguridad-y-continuidad)
11. [Modelo de datos](#11-modelo-de-datos)
12. [Soporte](#12-soporte)
13. [Conclusiones](#13-conclusiones)
14. [Si falta una fuente](#14-si-falta-una-fuente)

---

## 1. Principios

- **Resumen para negocio, técnica para técnicos.** En cada página con dos vistas, la vista resumen se lee sin saber de código; todo lo que nombra guards, decoradores, rutas, archivos, variables, endpoints, puertos o tablas va en «Ver información técnica» (p. ej. la matriz de acceso, las reglas de autorización y la sección de ambientes).

- **Descriptivo, no dictamen.** El reporte describe el sistema tal como está. Los riesgos son hallazgos con evidencia, no recomendaciones priorizadas. Única excepción: «Cómo robustecer el sistema» en Conclusiones, siempre anclada a un hallazgo ya documentado.
- **Nada inventado.** Módulos, entidades, roles, endpoints, cifras y criterios salen de ESTE proyecto en ESTA corrida. Un reporte con 8 secciones reales vale más que uno con 40 plausibles. Ambigüedades → nota metodológica, nunca resueltas por tu cuenta.
- **Reformular, no redactar de cero.** La prosa de negocio se reescribe desde la fuente (especificación, `resumen.json`), sin copiar su jerga.
- **Sin historial de cambios.** Omite oraciones tipo «Corrección especificación-vs-código…», «(change 123)», «fix aplicado en…», «(cerrado el…)». Si la anotación es la única fuente de un dato real, conserva solo el dato, sin fecha ni «corrección». (Los scripts ya quitan los paréntesis de historial del texto técnico.)
- **Español bien escrito.** Relee la frase completa al quitar verbos normativos («deberá») — «solo se puede entregar», nunca «solo se poder entregar». Sin dobles espacios, paréntesis vacíos ni comas huérfanas.
- **Cero secretos y cero detalle explotable.** Nunca cadenas de conexión, contraseñas, API keys, tokens, IPs internas, rutas sin protección ni versiones vulnerables. El HTML circula fuera del repositorio.
- **Sin ruido de proceso.** No escribas en el HTML criterios internos de la skill (p. ej. el límite de 15 secuencias cuando hay menos).

## 2. Páginas y condiciones

| Clave | Página | Grupo del menú | Condición | Quién la llena | Sección de `PRODUCT.md` que se inserta |
|---|---|---|---|---|---|
| `dashboard` | Resumen ejecutivo (página de inicio) | (enlace superior) | Siempre | Script (+ `dashboard.intro`) | Banda de datos del sistema (organización y proyecto ADO, Area Path, Epic, pantallas y procesos, fecha), sección 1 (arriba) y sección 2 Ficha técnica y trazabilidad ADO (al final) |
| `modulo-<slug>` | Una por **área de negocio** (un MOD con sus PAN; [extraccion-y-ajustes.md](extraccion-y-ajustes.md#áreas-de-negocio)) | Módulos | Una por área | Script (técnica, con los IND del MOD) + agente (resumen) | — |
| `arquitectura` | Arquitectura del sistema | Transversal | Si hay código analizable | Script (+ textos opcionales) | — |
| `diagramas` | Flujos de punta a punta | Transversal | Si hay secuencias, ciclo de vida o integraciones | Agente (secuencias, estados) | — |
| `usuarios-roles` | Usuarios, roles y permisos | Transversal | Si hay roles documentados o secciones 3 a 5 | Agente | Sección 3 Roles (tabla Rol con píldora · Nombre técnico · Alcance funcional, y seguridad de fila) y sección 4 Matriz de acceso por pantalla y proceso en la vista resumen; sección 5 Reglas de autorización (lo técnico) en «Ver información técnica» |
| `integraciones` | Integraciones y APIs | Transversal | Si hay sistemas externos, APIs entre módulos o sección 11 | Agente | Sección 11 Matriz de APIs con request y response (vista técnica) |
| `infraestructura` | Infraestructura, datos y tecnología | Transversal | Si hay stack, infraestructura o sección 9 | Agente (sin texto: el script pone solo el stack y los archivos de despliegue) | Sección 9 Ambientes, puesta en marcha y origen y frescura de los datos, en «Ver información técnica» |
| `operacion` | Operación, seguridad y continuidad | Transversal | Si alguna de sus 5 dimensiones tiene evidencia | Agente | — |
| `otros-modelo-datos` | Modelo de datos | Transversal | Si hay tablas o sección 10 | Script | Sección 10 MER (reemplaza el «modelo general» simplificado) |
| `catalogo` | Catálogo de pantallas y procesos | Soporte | Solo si la sección 6 no se puede repartir por módulo | Agente (`PRODUCT.md`) | Sección 6. Lo normal: cada «### 6.N <área> {#catalogo-<slug>}» va a la **vista técnica de su módulo** |
| `guia-soporte` | Guía rápida para Soporte | Soporte | Si hay sección 7 | Agente (bloque `CURADO`) | Sección 7 |
| `siglas` | Diccionario de siglas | Soporte | Si hay sección 8 | Agente (bloque `CURADO`) | Sección 8 |
| `conclusiones` | Conclusiones | Cierre | Siempre | Agente (sin texto: síntesis con cifras) | — |

Cuando una página tiene contenido del agente **y** su sección de `PRODUCT.md`, son una sola página: no repitas en `contenido.json` lo que ya dice el `.md` (p. ej. la matriz Rol × pantalla va en la sección 4, no en `paginas.usuarios-roles.tecnica.tablas`).

**No generes** Inventario Backend, Inventario Frontend ni «Funcionalidades no implementadas» como páginas propias. «Lo que no hace» va como tabla en su módulo y resumido en Conclusiones.

## 3. Resumen ejecutivo

Página de inicio. Arriba, la **banda de datos del sistema**: organización (remoto git), proyecto, Area Path y Epic de ADO (`especificaciones/README.md`; si no, «No consta»), cantidad de pantallas y procesos y fecha del informe. Debajo, la sección 1, los indicadores, los módulos y, al final, la sección 2 «Ficha técnica y trazabilidad ADO».


El script genera: indicadores calculados contando el DOM (`[data-stat]`: módulos, secciones, IND, RN, criterios, «lo que no hace», tablas, relaciones, módulos de código), una tarjeta por módulo (`nombre` → `sintesis` → conteos, en ese orden), barras de secciones por módulo (ancho proporcional) y el enlace real al repositorio (`git remote get-url origin`, convertido a HTTPS y sin credenciales; si no hay remoto, no hay tarjeta).

El agente aporta `modulos.<id>.sintesis`: **una oración** de 15–30 palabras derivada del propósito del módulo, redactada por ti (nunca «Módulo con N funcionalidades»). Ejemplo: propósito «Registra los pedidos de los clientes y su estado hasta la entrega» → síntesis «Registra los pedidos y sigue su estado hasta la entrega.»

## 4. Página de módulo (dos vistas)

Abre siempre en **Resumen ejecutivo**; el botón «Ver información técnica →» cambia de vista. Un directivo quiere saber qué hace; un técnico necesita rastrear un endpoint.

Un módulo es un **área de negocio** (un MOD). Si agrupa varios PAN, redacta el área completa en `modulos.<área>` (propósito, síntesis y actores del área; requerimientos y flujo del proceso entero). Si el área no trae `requerimientos`, la vista resumen muestra un bloque por PAN con su propio contenido (`modulos.<PAN>`) o, en su defecto, el de la especificación; sirve como transición, pero el propósito y la síntesis del área los escribes tú.

### Vista resumen (lenguaje de negocio: sin archivos, endpoints, tablas ni códigos fuera de los chips)

1. **¿Qué hace este módulo?** (`proposito`) — 2–4 frases para alguien que no conoce el sistema.
2. **¿Quién puede usarlo?** (`actores`) — incluye actores no humanos (procesos automáticos, sistemas externos). Si la especificación da el rol exacto, va entre paréntesis en el mismo chip: «Administrador (rol `ERPTQ.Proyecto.Administrador`)». El detalle de permisos vive solo en Usuarios, roles y permisos.
3. **Rejilla de requerimientos** (`requerimientos`) — una tarjeta por requerimiento de negocio; puede agrupar varias secciones de un mismo propósito (p. ej. cargar y revisar el historial). Campos: `titulo` en lenguaje natural (nunca «PAN-01-S1»), `requerimiento` (1–3 frases), `reglas` (reformuladas, sin citar RN-NN), `criterio` (condición verificable), `gherkin` y `refs` (los únicos códigos visibles).
   - **Gherkin: Dado, Cuando y Entonces, siempre los tres.** Si el criterio trae «condición → resultado», la condición alimenta *Cuando* y el resultado *Entonces*; si no, *Entonces* sale de la postcondición. Si no se pueden escribir los tres sin inventar, omite el Gherkin entero.
4. **Dependencias con otros módulos** (`dependencias`) — prosa de qué otros módulos usa y para qué. Sin dependencias: «Es un módulo fundacional: no depende de ningún otro».
5. **Flujo principal del proceso** (`flujo.mermaid`) — `flowchart TD` obligatorio, reglas en [diagramas-mermaid.md](diagramas-mermaid.md) (máx. 3 hijos por nodo, decisiones con RN, hojas con desenlace concreto).
6. `riesgos` (opcional) — hallazgos de riesgo del módulo, cada uno con evidencia.

«Lo que no hace» no va en esta vista. Si un campo queda vacío, el script pone texto tomado de la especificación y lo marca como automático en `datos/armado.json`: **reemplázalo** antes de entregar.

### Vista técnica (la arma el script desde la especificación)

En tablas, para leerla rápido: primero el **catálogo del módulo** (sección 6 de `PRODUCT.md`: por PAN, sus secciones con ADO y resumen, y los indicadores), después las pestañas: Secciones de pantallas y procesos (tabla resumen ID · Sección · Roles · Ruta · Estado y, por sección, una ficha con qué ve y qué puede hacer, filtros, indicadores, «Si falla», reglas, captura, ADO y criterios), **Indicadores** (una fila por `IND` con definición, fórmula o regla externa, umbrales, cómo leerlo y sus `CV`), Modelo de datos del área (ficha del MOD: granularidad, origen, frecuencia, seguridad de fila, jerarquías), Reglas de negocio, Lo que no hace y Fuentes revisadas.

Cabecera con conteos, nota metodológica (fuente, cómo se agrupó, código que lo implementa con enlace a su diagrama de arquitectura, más `notas` del agente) y **una pestaña por tipo** (nunca una por tarjeta). Cada tarjeta es colapsable. La etiqueta literal **«Posibles criterios de aceptación»** alimenta el indicador de criterios.

## 5. Arquitectura del sistema

La genera el script desde el código: diagrama general por capas, **patrones de arquitectura y de diseño** (tabla + una ficha con evidencia por patrón; [arquitectura-patrones.md](arquitectura-patrones.md)), diagrama de todas las conexiones con filtro y un diagrama por módulo. Detalle en [arquitectura-diagramas.md](arquitectura-diagramas.md). Textos opcionales del agente: `arquitectura.intro`, `arquitectura.general`, `arquitectura.conexiones` (qué destaca: el módulo central, bloques muy acoplados, dependencias circulares), `arquitectura.patrones` (una frase «En este sistema» por patrón) y `arquitectura.integraciones` (qué, cómo y cuándo de cada sistema externo; ver sección 9), siempre basados en lo que muestran los diagramas y la evidencia.

## 6. Flujos de punta a punta

Procesos que atraviesan varios módulos de negocio (antes «Diagramas transversales»). La clave de la página sigue siendo `diagramas` (referencia `@diagramas`).

Todo lo redacta el agente en `diagramas[]`, con `grupo` (no hay diagramas automáticos en esta página; si no hay ninguno, la página no se genera):
- **Secuencias** — **un `sequenceDiagram` por cada secuencia** (flujo de negocio con 2 o más actores o módulos) **del sistema; si hay más de 10, como máximo 10**. El extractor decide cuáles: `resumen.json → secuencias` trae `candidatas` (total), `requeridas` (= mín(candidatas, 10)), el `criterio` y las `seleccionadas` (id, título, PAN, secciones, participantes, módulos y externos cruzados). El agente redacta el Mermaid de **cada una de las seleccionadas** (ni más ni menos), leyendo solo esas secciones con `node scripts/consultar_spec.js --salida <salida> --func PAN-01-S1,PAN-02-S1`. `verificar-navegador.mjs` falla si hay menos o más de las requeridas o si alguna no se dibuja.
- **Ciclo de vida** — un `stateDiagram-v2` de la entidad central del dominio.
- **Integraciones** — `flowchart LR` de sistemas externos (se reutiliza en Integraciones y APIs).

## 7. Usuarios, roles y permisos

Responde qué rol habilita cada acción, **de dónde viene** (identidad corporativa/OIDC vs. aplicación local; pueden coexistir: dilo) y **dónde se asigna**. Fuentes en orden: `roles` de los PAN y `roles.ts` → seguridad de fila de los MOD → `arquitectura.backend.seguridad` de `resumen.json` (dependencias de sesión y de rol) → lectura puntual del archivo que la fuente señale. Nunca generes roles a partir de quién aparece en un texto.
- Resumen: `proposito` (cuántos roles, origen, cómo se separan) + una tarjeta por rol con campos `QUÉ PUEDE HACER`, `DE DÓNDE VIENE`, `DÓNDE SE ASIGNA` y `refs`.
- Técnica: `meta` (conteos) y `nota` (qué se confirmó de cada origen). La tabla de roles y la matriz de acceso **no** van en `contenido.json`: viven en las secciones 3 y 4 de `PRODUCT.md`, con su formato fijo.
Las secciones 3 y 4 de `PRODUCT.md` se insertan en la vista resumen y la 5 en la técnica; no dupliques en `contenido.json` la matriz de acceso ni la tabla de roles del `.md`. Sin roles documentados ni secciones 3 a 5 → la página no se genera.

## 8. Integraciones y APIs

Con qué sistemas habla el proyecto, por qué, cómo y cuándo; también APIs entre módulos propios que cruzan un límite claro. Fuentes: las `INT` de la especificación (tipo automática o manual, qué hace, cuándo, si falla, quién prepara el insumo), `arquitectura.externos` y conexiones `ext` del resumen.
- Resumen: `proposito` + tarjeta por integración con `PARA QUÉ SE USA`, `QUÉ TAN SEGUIDO SE USA` (momento concreto del flujo), `QUÉ PASA SI FALLA` (solo si está documentado) y `refs`; diagrama de integraciones si existe.
- Técnica: pestañas `APIs expuestas` (Método y ruta, Consumido por, Autenticación, Formato; opcionales Versión, Datos que expone, Manejo de errores, Límites) y `APIs consumidas` (Sistema origen, Para qué, Frecuencia, Qué pasa si no responde; opcionales Datos, Reintentos, Contrato). Campo sin evidencia → se omite, nunca «No documentado». Protocolo o autenticación no confirmados → nota metodológica.
La matriz de APIs con request y response (sección 11 de `PRODUCT.md`) va en la vista técnica; las pestañas `APIs expuestas` / `APIs consumidas` resumen, la sección 11 es el contrato completo. Sin sistemas externos, APIs entre módulos ni sección 11 → la página no se genera.

## 9. Infraestructura, datos y tecnología

Dónde corre, con qué está hecho y dónde vive la base de datos. Fuentes: MOD (origen, frecuencia, volumen) y documentos de arquitectura, `fuentes.stack` y `fuentes.despliegue` de `resumen.json` (pipelines, Dockerfile, compose, Kubernetes/Helm, IaC, web.config), migraciones. Del despliegue solo hechos estructurales (servicios, imagen base, puertos, **nombres** de variables, etapas, tipo de cómputo declarado, servicios gestionados por nombre).
- Resumen: `proposito` (ambientes, tipo de infraestructura si está confirmado) + tarjetas por ambiente/componente (`QUÉ ALOJA`, `NOMBRE / UBICACIÓN`) + `stack` (Backend, Frontend, Base de datos —declara los dos motores si hay dos—, Librerías clave citadas en otras partes, Otros sistemas → solo nombres con chip a Integraciones) + diagramas de despliegue y de topología **solo si la fuente lo permite**.
- Técnica: pestañas `Base de datos (N)` y `Componentes de despliegue (N)`.
Nunca asumas la nube, el proveedor o el tipo de cómputo por plausibilidad: sin tarea de despliegue, plantilla IaC o manifiesto que lo declare, no lo dibujes y dilo en la nota.

**Diagrama de infraestructura (lo genera el script, no el agente).** `extraer.js` reúne la evidencia en `datos/infra.json` y su resumen en `resumen.json → infraestructura` (nunca valores de variables ni secretos). Cuenta 6 elementos con constancia: **E1** ambientes (2 o más ramas o etapas de despliegue en los pipelines), **E2** pipeline de CI/CD, **E3** alojamiento o servidor declarado (web server, contenedor, IaC), **E4** motor de base de datos, **E5** sistemas externos, **E6** componentes backend o frontend. **Umbral de «datos suficientes»: al menos 4 de los 6, incluyendo E6 y (E4 o E3).** Si se alcanza, `armar_reporte.js` agrega a la página **dos diagramas con detalle** ([infraestructura-detalle.md](infraestructura-detalle.md)): *Ambientes y despliegue* (repositorio → pipelines → un recuadro por ambiente con rama, etapa, entorno, variables y alojamiento de cada componente) y *Componentes en ejecución y conexiones* (usuarios → frontend → API → base de datos y sistemas externos; **cada flecha dice qué viaja, cómo y cuándo**). El agente afina el qué y el cuándo en `arquitectura.integraciones`. Si no se alcanza, **no se dibuja** y la página muestra el aviso `#infra-sin-diagrama` con la cifra y lo que falta; el agente no lo reemplaza con un diagrama propio salvo que lo declare una fuente (en ese caso lo escribe en `paginas.infraestructura.resumen.diagramas` y el automático se omite). `verificar-navegador.mjs` exige el diagrama con datos suficientes y el aviso sin ellos.

## 10. Operación, seguridad y continuidad

Cómo se despliega, se protege, se vigila, se respalda y crece. **Filtra lo ya leído** (RN `[técnica]`, Lo que no hace, despliegue) y abre como máximo 1–3 documentos más.

| Dimensión | Pregunta | Se llena con |
|---|---|---|
| Despliegue | ¿Cómo llega un cambio a producción y quién lo aprueba? | flujo de ramas, pipelines, migraciones al arrancar |
| Seguridad | ¿Qué controles protegen al sistema y sus datos? | RN `[técnica]` de seguridad, dependencias de seguridad y pipeline de `resumen.json`, resumen del último reporte de auditoría |
| Monitoreo | ¿Cómo se sabe que está sano y quién se entera si falla? | RN `[técnica]` de auditoría, endpoints de salud, «Si falla» de las INT |
| Respaldos y continuidad | ¿Qué copias hay, cuánto dato se perdería, cuánto tarda en recuperarse? | documentos de operación (si los hay) |
| Capacidad | ¿Para cuánta carga está pensado? | Volumen de los MOD, RN `[técnica]` de rendimiento, caché L1/L2 |

- Resumen: `proposito` + una tarjeta por dimensión con evidencia (`QUÉ EXISTE`, `CÓMO FUNCIONA`, `ESTADO SEGÚN LAS FUENTES`, `refs`) + aviso `id: "ops-sin-doc"` con las dimensiones sin evidencia: «No se encontró documentación de … en las fuentes revisadas». **«No documentado» no es «no existe».**
- Técnica: una pestaña por dimensión con tarjetas (Descripción, Evidencia, Estado, Referencias y el opcional de la dimensión).
- Seguridad sin detalle explotable: describe el control y su estado; de hallazgos abiertos solo la categoría y el nombre y fecha del reporte de auditoría.

## 11. Modelo de datos

La arma el script: indicadores, **modelo entidad-relación** de la sección 10 de `PRODUCT.md` (un diagrama por bloque `erDiagram`, dibujado sin red por `_mer.js`, con sus tablas de entidades y relaciones; sin sección 10, el **modelo general**: las 12–20 tablas más conectadas con sus FK reales rotuladas, declarando cuántas de cuántas), explorador con buscador y filtro por bloque, tarjeta por tabla (columnas, FK salientes, referenciada por, índices, botón de diagrama de relaciones) y lista de revisiones de Alembic. Tablas, columnas, FK e índices salen de los modelos SQLAlchemy (`Base.metadata`).

## 12. Soporte

Carpeta del menú con las páginas que Soporte usa con un caso abierto: **Catálogo de pantallas y procesos** (sección 6, con el Work Item de ADO de cada PAN, sección e IND), **Guía rápida para Soporte** (sección 7) y **Diccionario de siglas** (sección 8). Se renderizan desde `PRODUCT.md`; las secciones 7 y 8 son bloques `CURADO` (llevan la insignia «Curado» y sobreviven a cada regeneración).

## 13. Conclusiones

- Resumen: `proposito` (3–5 frases: qué hace el sistema en conjunto, cuántos módulos, cómo se relacionan — apóyate en las dependencias y en el módulo central de la arquitectura); `avisos` con hallazgos transversales (enlazan con chips a la tarjeta original); `tarjetas` de **Cómo robustecer el sistema**: «qué se observa» → «qué se sugiere», cada una con chip al hallazgo exacto (RN en ❓, «lo que no hace», riesgo de una nota, aspecto de `ops-sin-doc`). Sin prioridades tipo crítico/alto. «Documentar X» cuando solo falta evidencia, nunca «implementar X». Sin hallazgos reales → sin sugerencias (nada genérico).
- Técnica: nota de cómo se construyeron los hallazgos (de qué módulos salió cada uno).

## 14. Si falta una fuente

| Situación | Acción |
|---|---|
| No hay modelos SQLAlchemy | Sin página de Modelo de datos ni sus indicadores (automático) |
| No hay IND, CV, «lo que no hace» o criterios | No se muestran; nunca los redactes tú |
| No existe `especificaciones/especificaciones.json` | **Detente**: pide correr `scripts/validar_especificaciones.py` |
| `especificaciones/` sin PAN | Arquitectura, MER y APIs desde el código, sin módulos de negocio ni catálogo; dilo en la entrega y ofrece `especificacion-funcional` |
| La aplicación FastAPI no se puede importar | `extraer_api.py` se detiene con el error: instala las dependencias del API (o usa `--python`); no hay informe sin la introspección. Dilo en la entrega y, si el usuario lo pide, documenta la arquitectura con diagramas Mermaid en `diagramas[]` |
| No hay `PRODUCT.md` | El informe sale sin las páginas de Soporte ni las secciones 1 a 11; solo es válido con formato `solo-html`. Dilo en la entrega |
| No hay ninguna fuente utilizable | **Detente** y explica qué buscaste y qué falta; no generes un informe de ejemplo |
