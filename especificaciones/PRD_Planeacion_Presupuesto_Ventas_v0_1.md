# PRD — Aplicación de Planeación de Presupuesto de Ventas (Planner) v0.2

- **Empresa:** Tecnoquímicas (TQ Grupo)
- **Autor:** Nico
- **Estado:** Borrador v0.2 — documento de trabajo, fuente única de verdad
- **Cambio de la v0.2 (2026-12-28):** el Orquestador permite moverse por la aplicación y aplicar filtros por voz (RF-45, §10.1, §10.8 y §12.1)
- **Stack de referencia:** Plantilla de Visualización TQ (v1.1.0) — React 19 + TypeScript + ECharts (frontend), Python con FastAPI (backend), SQL Server en Azure, Azure App Service Linux, DWH corporativo como hub de datos

---

## 0. Instrucciones para Claude Code (cómo montar la aplicación con la plantilla)

Este PRD se implementa sobre la **Plantilla de Visualización TQ**. Antes de escribir código:

1. Lee `AGENTS.md`, `README.md`, `<Proyecto>.API/Documentacion.md` y `<Proyecto>.WEB/Documentacion.md` de la plantilla. Sus convenciones mandan sobre cualquier detalle técnico de este PRD que las contradiga, salvo las extensiones aprobadas en la sección 7.2.
2. Sigue el **Escenario 3 — Producto mixto** de `AGENTS.md`: las pantallas de planeación son de tipo *proceso* (escriben datos) y los dashboards de tipo *tablero*.
3. Empieza siempre por el skill `especificacion-funcional`: traduce este PRD a `especificaciones/` (cada módulo M1–M8 → `MOD`; cada pantalla → `PAN`; cada RF → reglas `RN` y criterios `CA`). Respeta las **paradas** de los skills: presenta el inventario y espera aprobación antes de seguir.
4. Construye primero la **fase MOCK** con datos sintéticos (`scripts/datos_demo.py`) para validar la experiencia de usuario con Planners. No pases a DESA sin validación del negocio.
5. Renombra la identidad de la plantilla (sección "Renombrar la aplicación" del README) en el primer PR.
6. Secretos: nunca en código ni en `.env` versionado. Usa marcadores (`#{VARIABLE}#` o `MY_SECRET_HERE`) y deja que el usuario los complete.
7. Primer experimento técnico de la PoC: resolver la brecha **"Estado en memoria del motor"** (sección 7.2) antes de construir el motor completo.
8. Toda tecnología fuera del stack de la plantilla (Polars, librería de cuadrícula, SDK de LLM/voz) se marca como *pendiente de aprobación de TI* y no se instala sin confirmación del usuario.

---

## 1. Propósito y contexto

Hoy Oracle EPM es el lugar donde se **concreta** el presupuesto de ventas por mercados: allí queda registrada la cifra final. Pero el ejercicio de **planear** —reunir y cruzar datos, analizar el mercado y la competencia, cuestionar el forecast, definir cifras, pensar escenarios y tomar decisiones— ocurre por fuera de la herramienta, en archivos y análisis dispersos.

El propósito de esta aplicación no es reemplazar a EPM por otra herramienta, sino **entregar a los usuarios una herramienta para planear**: un espacio donde construyen, cuestionan y deciden sus cifras con el apoyo de capacidades de IA, y que produce como resultado la cifra mensualizada lista para concretarse en los sistemas corporativos. Por eso el cálculo, la mensualización y los escenarios viven en la aplicación, y EPM (mientras siga vigente) recibe las cifras finales a los niveles superiores que requiera.

El usuario principal es el **Planner**, quien construye el presupuesto de ventas a partir de un modelo que encadena cuatro variables: **mercado, participación, evacuación y colocación**. La aplicación incorpora **agentes de IA agénticos con interacción por voz** que consultan información, generan dashboards al vuelo, emiten conclusiones, sugieren cifras y las cargan al plan, de modo que el Planner no tenga que ingresar dato a dato.

## 2. Objetivos

- Llevar a una sola herramienta el ejercicio completo de planear (analizar, definir cifras, decidir), que hoy ocurre por fuera de EPM, y entregar como resultado la cifra lista para concretarse.
- Permitir planear a cualquier nivel de agregación (año, trimestre, resto de año, marca foco, total línea) y entregar siempre una cifra mensualizada al grano base.
- Reducir drásticamente el ingreso manual mediante agentes que proponen y cargan cifras con aprobación del Planner.
- Dar al Planner contexto analítico (mercado, competencia, forecast, inventarios) dentro del mismo flujo de planeación.
- Garantizar trazabilidad total: quién, qué, cuándo y por qué cambió cada cifra (humano o agente).

## 3. Alcance

**Dentro del alcance:** motor de cálculo del modelo de cuatro variables; motor de restricciones y distribución (tiempo y producto); gestión de versiones de forecast y de plan; comparación plan vs. forecast vs. real; dashboards dinámicos generados por agentes; interacción por voz y chat; proyección de inventario en cliente; exportación de cifras a EPM y al DWH.

**Fuera del alcance (v0.1):** modelo estadístico formal entre inventario y cobertura (se habilita la captura de datos para construirlo después); planeación a nivel SKU; flujos de aprobación multinivel complejos (por definir).

## 4. Usuarios y roles

- **Planner:** construye y ajusta el plan de su(s) país(es), línea(s) y marca(s); conversa con los agentes; aprueba propuestas.
- **Administrador funcional:** gestiona maestras, métodos de distribución, calendarios de cierre y versiones.
- **Consumidor (gerencia, ventas):** consulta dashboards y versiones aprobadas.
- **Agentes de IA:** actores del sistema con permisos acotados; solo proponen escrituras, nunca las confirman.

> En la plantilla, los roles humanos se implementan como `ERPTQ.<Proyecto>.<Rol>` en `src/auth/roles.ts` y `auth/roles.py`, aplicados en ruta, menú y endpoints.

## 5. Modelo de negocio

### 5.1 Variables

- **Mercado:** tamaño del mercado de la marca.
- **Participación:** porcentaje del mercado al que aspira la marca.
- **Evacuación:** mercado × participación. Representa el sell-out.
- **Colocación:** venta de TQ al cliente (sell-in), obtenida de la evacuación a través del **índice de cobertura**.

### 5.2 Relación mercado–participación–evacuación

Como evacuación = mercado × participación, en cada celda solo dos de las tres variables pueden ser entrada; la tercera se deriva. Se define un **modo de cálculo** por celda o por escenario:

- Modo por defecto: mercado y participación son entrada; evacuación es calculada.
- Modo alterno: mercado y evacuación son entrada; participación se despeja.

La participación **no es aditiva**: la participación de un trimestre o año es evacuación total ÷ mercado total (ponderada), nunca el promedio simple de los meses. Si el Planner fija una participación agregada, el motor la distribuye de forma que la ponderación cuadre con la curva del mercado.

### 5.3 Índice de cobertura y colocación

- La cobertura por defecto se calcula con el promedio histórico de la relación evacuación–colocación tomado de la fuente (DWH).
- El Planner la ajusta libremente por mes según su criterio, considerando inventarios de clientes y eventos comerciales.
- **Llenados de piscina:** eventos en los que se carga inventario al cliente antes de su evacuación. Se registran como eventos con nombre, fecha, alcance y monto, separados de la tendencia.
- **Proyección de inventario en cliente:** inventario final del mes = inventario inicial + colocación − evacuación. A partir del inventario inicial del DWH se calculan los días de inventario proyectados, para que el Planner vea el efecto de su cobertura.
- Hoy no existe un modelo formal inventario–cobertura. La aplicación almacena coberturas, eventos e inventarios reales para construirlo en una fase posterior.

### 5.4 Dimensionalidad y grano

| Dimensión | Nivel de planeación |
| --- | --- |
| Geografía | País |
| Producto | Marca y mercado de la marca |
| Tiempo | Mes |
| Cliente | Tipo venta |

Todas las variables se planean al mismo nivel. El **único grano almacenado es mensual** por país × marca/mercado × tipo venta. Año, trimestre, resto de año, línea y total país son vistas derivadas.

Una marca pertenece a un único mercado; un mercado contiene una o varias marcas. El mercado también se abre por tipo venta.

Cada variable puede tener su propia curva mensual.

## 6. Requerimientos funcionales

### M1 — Motor de cálculo del modelo

| ID | Requerimiento |
| --- | --- |
| RF-01 | Calcular evacuación = mercado × participación en el grano mensual, según el modo de cálculo vigente de la celda. |
| RF-02 | Permitir cambiar el modo de cálculo (qué variable se deriva) por celda, por grupo de celdas o por escenario. |
| RF-03 | Calcular colocación a partir de evacuación e índice de cobertura mensual. |
| RF-04 | Agregar a año, trimestre, resto de año, línea y total país respetando la no aditividad de participación y cobertura (cálculo ponderado). |
| RF-05 | Recalcular en cascada todas las variables dependientes ante cualquier cambio, en tiempo interactivo. |

### M2 — Motor de restricciones y distribución

| ID | Requerimiento |
| --- | --- |
| RF-06 | Cada celda puede estar **fijada** por el Planner o **calculada** por el motor. |
| RF-07 | Permitir definir cifras a total año, total trimestre o resto de año como restricción; el motor las reparte a meses. |
| RF-08 | Métodos de distribución temporal: estacionalidad histórica, forma del forecast, partes iguales y curva personalizada. Cada variable puede tener su propia curva. |
| RF-09 | Respetar meses fijados: el residual de la restricción se reparte solo entre los meses no fijados. |
| RF-10 | Resto de año: los meses cerrados quedan como reales bloqueados; lo definido se reparte entre los meses abiertos. |
| RF-11 | Distribución en producto (marcas foco): el Planner fija la cifra de N marcas y del total línea; las demás marcas se recalculan con el residual. |
| RF-12 | Métodos de distribución en producto: peso histórico, proporción del forecast o método personalizado; el sistema sugiere el método y el Planner decide. |
| RF-13 | Detectar y reportar restricciones contradictorias (por ejemplo, marcas foco que superan el total línea) antes de aplicar. |

### M3 — Forecast, versiones y escenarios

| ID | Requerimiento |
| --- | --- |
| RF-14 | Almacenar múltiples versiones de forecast por variable (estadístico, de agentes, externo), con fecha y origen. |
| RF-15 | Gestionar versiones de plan y escenarios (base, optimista, pesimista u otros) con copia y comparación. |
| RF-16 | Comparar plan vs. forecast vs. real vs. año anterior en cualquier nivel de agregación, con brechas absolutas y porcentuales. |
| RF-17 | Congelar una versión aprobada como fuente para exportación a EPM y DWH. |

**Explicabilidad del forecast** (el Planner con frecuencia cuestiona el forecast):

| ID | Requerimiento |
| --- | --- |
| RF-42 | Almacenar las características de cada forecast: modelo, ventana histórica usada, crecimientos históricos considerados, estacionalidad, tendencia, eventos excluidos o incluidos, intervalos de confianza y error histórico (backtest). |
| RF-43 | Las herramientas del Analista analizan el forecast con esas características y explican en lenguaje no técnico por qué el forecast determina lo que determina. |
| RF-44 | Contrastar la cifra del Planner con los supuestos del forecast, señalando qué supuesto debería cambiar para llegar a su cifra. |

### M4 — Cobertura e inventario en cliente

| ID | Requerimiento |
| --- | --- |
| RF-18 | Proponer la cobertura por defecto con el promedio histórico evacuación–colocación (ventana configurable). |
| RF-19 | Permitir al Planner ajustar la cobertura por mes, con justificación opcional. |
| RF-20 | Registrar llenados de piscina como eventos (nombre, fecha, alcance país/marca/tipo venta, monto). |
| RF-21 | Proyectar inventario en cliente y días de inventario a partir del inventario inicial del DWH. |
| RF-22 | Alertar cuando los días de inventario proyectados salen del rango histórico configurado. |
| RF-23 | Conservar coberturas, eventos e inventarios reales como dataset para un futuro modelo inventario–cobertura. |

### M5 — Agentes de IA y conversación por voz

| ID | Requerimiento |
| --- | --- |
| RF-24 | El Planner conversa con la aplicación por voz y por chat, en español, con transcripción visible. |
| RF-25 | Los agentes responden preguntas sobre las variables (ej. "cómo está el mercado de mi marca y qué competidores vienen creciendo") con un dashboard generado y conclusiones escritas. |
| RF-26 | Los agentes operan solo mediante herramientas tipadas: consultar mercado, consultar competencia, consultar forecast, consultar inventario, generar gráfico, fijar celda, redistribuir, cambiar modo de cálculo, registrar evento. |
| RF-27 | Los agentes no inventan cifras: todo número mostrado proviene de una herramienta con fuente trazable. |
| RF-28 | Toda escritura de un agente queda como **propuesta** con vista previa del impacto (antes/después por variable y nivel); el Planner la aprueba, ajusta o rechaza. |
| RF-29 | Los agentes sugieren cifras (participación, cobertura, método de distribución) con su razonamiento y los datos que lo soportan. |
| RF-30 | El Planner puede dar instrucciones de modelo por voz (ej. "fija estas 3 marcas y reparte el resto por peso histórico") y el agente las traduce a operaciones del motor. |
| RF-31 | Evaluación de viabilidad: el agente contrasta la participación propuesta con la dinámica de competidores y la historia, y emite una alerta si la meta luce poco alcanzable. |
| RF-45 | El Orquestador permite moverse por la aplicación por voz: abre las pantallas que el rol del Planner puede ver, aplica sus filtros y cambia lo que se ve, como el forecast de la Gráfica o el dashboard de la Tabla (ej. "llévame a la gráfica de Ecuador", "muestra el forecast"), sin abrir el panel del asistente. La misma orden puede además cambiar el plan de llegada o preguntar por él ("ve a Ecuador y pon marzo en 500"). Solo por voz, sin guardar ni descartar cambios. |

### M6 — Dashboards e informes dinámicos

| ID | Requerimiento |
| --- | --- |
| RF-32 | Los agentes devuelven **especificaciones de visualización** (tipo de gráfico, datos, filtros) que la interfaz renderiza como opciones de ECharts; no se genera código libre. |
| RF-33 | Catálogo base de vistas: evolución de mercado, participación por competidor, plan vs. forecast, puente de colocación, inventario y días de inventario. |
| RF-34 | El Planner puede fijar un dashboard generado a su espacio de trabajo y reutilizarlo. |
| RF-35 | Desde cualquier gráfico se puede navegar a la cuadrícula de planeación filtrada en el mismo contexto. |

### M7 — Integraciones

| ID | Requerimiento |
| --- | --- |
| RF-36 | Ingesta desde el DWH: reales de mercado, competencia, evacuación, colocación, inventarios de clientes y maestras (país, marca, mercado, tipo venta). |
| RF-37 | Exportación de la versión aprobada a EPM a los niveles superiores requeridos, mientras EPM siga vigente. |
| RF-38 | Publicación de versiones aprobadas al DWH para consumo de informes corporativos. |

### M8 — Gobierno, seguridad y auditoría

| ID | Requerimiento |
| --- | --- |
| RF-39 | Seguridad por país, línea y marca según el rol del usuario; los agentes heredan los permisos del Planner. |
| RF-40 | Auditoría de cada cambio: usuario o agente, valor anterior y nuevo, método, justificación y fecha. |
| RF-41 | Calendario de planeación con apertura y cierre de periodos y bloqueo de versiones. |

## 7. Arquitectura propuesta (alto nivel)

- **Frontend (React 19 + TypeScript, Tailwind CSS v4, ECharts):** cuadrícula de planeación con edición masiva, panel conversacional (voz y chat) y lienzo de dashboards que renderiza especificaciones de visualización como opciones de ECharts.
- **Backend (Python con FastAPI):** API de planeación, servicio de propuestas, versiones y auditoría, seguridad y orquestador de agentes.
- **Motor de cálculo:** corre dentro del backend en Python, en memoria y **vectorizado** sobre pandas y NumPy (Polars como opción si el benchmark lo justifica); resuelve el modelo de cuatro variables y el motor de restricciones y distribución sobre el grano mensual.
- **Capa de agentes:** LLM con herramientas tipadas sobre la API; voz mediante un modelo de voz en tiempo real; las escrituras pasan por la cola de propuestas.
- **Datos:** SQL Server en Azure con esquema estrella para plan, forecast y real, esquema versionado con migraciones de Alembic; sincronización con el DWH.

**Regla central:** los agentes solo proponen; el Planner aprueba antes de que algo se escriba.

```mermaid
flowchart TB
    P["Planner<br/>habla, edita y aprueba"]

    subgraph FE["Frontend · React 19 + TypeScript + ECharts"]
        FE1["Cuadrícula<br/>edición masiva · respuesta &lt; 100 ms"]
        FE2["Dashboards<br/>pinta los gráficos que piden los agentes"]
        FE3["Propuestas<br/>aprobar, ajustar o rechazar"]
        FE4["Voz y chat<br/>transcripción visible"]
    end

    subgraph BE["Backend · Python (FastAPI)"]
        BE1["API de plan<br/>lectura y edición"]
        BE2["Propuestas<br/>simular y aplicar"]
        BE3["Versiones y auditoría"]
        BE4["Seguridad<br/>por país y marca"]
    end

    subgraph AG["Agentes de IA"]
        ORQ["Orquestador<br/>único interlocutor por voz"]
        AN["Analista<br/>solo lectura<br/>Consulta · Análisis · Visualización"]
        PL["Planificador<br/>solo propuestas<br/>Propuesta · Consulta (lectura)"]
    end

    subgraph MO["Motor de cálculo vectorizado en memoria · pandas y NumPy"]
        MO1["Sesión<br/>plan del contexto en memoria"]
        MO2["Grafo de cálculo<br/>recálculo incremental"]
        MO3["Restricciones<br/>año, trimestre, marcas foco"]
        MO4["Simulaciones<br/>copias aisladas"]
    end

    DWH["DWH corporativo<br/>reales, inventarios, maestras"]
    DB["Base de la app<br/>SQL Server en Azure · esquema estrella"]
    EPM["Oracle EPM<br/>recibe la versión aprobada"]

    P --> FE
    FE -- "REST y WebSocket" --> BE
    FE4 -- voz --> ORQ
    ORQ --> AN
    ORQ --> PL
    AG -- "tools tipadas" --> BE
    BE -- recalcula --> MO
    MO -- "persistencia diferida" --> DB
    DWH -- ingesta --> DB
    DB -- publica --> DWH
    DB -- exporta --> EPM
```

El Planner trabaja en una sola pantalla. Los agentes llaman la API con tools tipadas y solo crean propuestas; el motor en memoria las simula en copias aisladas y las aplica cuando el Planner aprueba. La base de la aplicación persiste en segundo plano, se alimenta del DWH y publica la versión aprobada al DWH y a Oracle EPM.

### 7.1 Decisión de diseño: backend en Python y motor vectorizado

**Decisión:** el backend se construye en Python con FastAPI, estándar corporativo de la Plantilla de Visualización TQ, y el motor de cálculo corre en el mismo servicio con operaciones vectorizadas sobre pandas y NumPy. El frontend se mantiene en React.

**Por qué:** la velocidad de la aplicación depende del motor de cálculo, no del framework de la API. Recalcular, redistribuir, simular propuestas y analizar series son operaciones sobre el bloque mes × marca × tipo venta, y vectorizadas se resuelven en código nativo (NumPy y pandas operan sobre arreglos en C). Polars, escrito en Rust, queda como opción si el benchmark de la PoC muestra que pandas no alcanza las metas de respuesta; por estar fuera del stack de la plantilla, requiere aprobación de TI.

- **Cálculo vectorizado:** recalcular un bloque completo es una operación sobre columnas, no un ciclo celda a celda.
- **Reutilización:** el pipeline de pronóstico de mercados ya está en Python; las tools de forecast y explicabilidad usan el mismo código y librerías.
- **Agentes de IA:** los SDK de modelos de lenguaje, voz y orquestación de agentes tienen soporte de primera clase en Python.

**Reglas de implementación:**

- Todo cálculo del motor se expresa vectorizado; no se permiten ciclos por celda en Python.
- Las simulaciones de propuestas y los análisis pesados corren en workers aparte, para no bloquear los requests interactivos.
- Enrutamiento por contexto: cada sesión de planeación se atiende siempre en la instancia que tiene su bloque en memoria; se escala horizontalmente repartiendo contextos entre instancias.

**Alternativa descartada:** NestJS (Node), usado en PyG Histórico. Es igual de rápido para atender requests, pero no aporta ventaja en cálculo numérico ni en forecast, separaría el motor del ecosistema de datos en Python y está fuera del estándar de la Plantilla de Visualización TQ.

### 7.2 Plantilla corporativa de Visualización TQ

El proyecto se construye sobre la Plantilla de Visualización TQ (v1.1.0), estándar corporativo que fija el stack, la seguridad, el despliegue y el método de desarrollo. Lo que la plantilla no cubre se agrega como extensión, con las decisiones de la tabla de brechas.

| Capa | Estándar de la plantilla |
| --- | --- |
| Backend | Python 3.12, FastAPI, SQLAlchemy 2, Pydantic 2, Gunicorn |
| Frontend | React 19, TypeScript 5, Vite, Tailwind CSS v4, ECharts, Material Symbols |
| Datos | SQL Server en Azure (pyodbc); esquema solo por migraciones de Alembic |
| Seguridad | IdentityServer TQ (OIDC / JWT); roles `ERPTQ.<Proyecto>.<Rol>` en pantallas, menú y endpoints |
| Despliegue | Azure App Service Linux; pipelines de Azure DevOps |
| Pruebas | pytest, Vitest con React Testing Library, Playwright; cobertura mínima de 80 % |
| Método | Especificación funcional (MOD, PAN, IND, RN, CA); fases MOCK → DESA → OPT; Centro de Ayuda, videos por rol e informe de producto |

**Brechas frente a la plantilla y extensiones**

| Brecha | Qué hace la plantilla | Qué necesita el proyecto | Decisión |
| --- | --- | --- | --- |
| Estado en memoria del motor | API sin estado con varios workers (`gunicorn -w 4`) y caché por worker | El plan del Planner vive en memoria durante su sesión, con recálculo incremental | **Pendiente:** servicio de motor separado con afinidad por sesión, o estado compartido. Se define en la PoC. |
| Librería de cálculo | Vectoriza con pandas | Cálculo vectorizado sobre el bloque de planeación | Arrancar con pandas y NumPy; Polars solo si el benchmark lo justifica, con aprobación de TI. |
| Tiempo real | Sin WebSocket (la plantilla lo deja pendiente) | Los recálculos llegan a la pantalla al instante | Agregar WebSocket (soportado por uvicorn) y habilitarlo en App Service. |
| Agentes de IA y voz | No incluidos | Orquestador, Analista, Planificador, tools, voz y cola de propuestas | Módulos nuevos; auditoría `tq-ciber-audit-projectia` (seguridad de IA y prompt injection) sin hallazgos críticos ni altos antes de cada PR a `pruebas` o `main`. |
| Cuadrícula de planeación | Componente `Table` básico, orientado a lectura | Edición masiva con respuesta visual menor a 100 ms | Evaluar una librería de cuadrícula de alto rendimiento; requiere aprobación por estar fuera del stack. |

**Del PRD a la especificación de la plantilla:** cada módulo M1–M8 se vuelve un MOD, cada pantalla un PAN y cada requerimiento funcional se traduce en reglas (RN) y criterios de aceptación (CA). Las pantallas de planeación son de tipo proceso y siguen el Escenario 3 de la plantilla (producto mixto); la fase MOCK se usa para validar la experiencia de usuario con Planners antes de construir el backend.

## 8. Requerimientos no funcionales (preliminares)

- Recálculo interactivo de una marca–país completa en menos de 2 segundos (por validar en PoC).
- Respuesta conversacional con primer contenido en menos de 3 segundos.
- Trazabilidad del 100 % de las escrituras de agentes.
- Despliegue en Azure App Service Linux con los pipelines de Azure DevOps de la Plantilla de Visualización TQ.

## 9. Preguntas abiertas

- [ ] ¿Qué fuentes de mercado y competencia existen hoy en el DWH y con qué periodicidad?
- [ ] ¿Qué niveles superiores exige EPM para la carga final y por cuánto tiempo seguirá vigente?
- [ ] ¿Hay flujo de aprobación del plan (por ejemplo, Planner → gerente) y cuántos niveles?
- [ ] ¿Qué ventana histórica se usa para el promedio de cobertura y para la estacionalidad?
- [ ] ¿Cuántos Planners concurrentes y cuántas combinaciones país–marca–tipo venta hay?
- [ ] ¿Se permiten fuentes externas de mercado para los agentes?
- [ ] ¿Qué modelo de voz y LLM se usará y bajo qué políticas de datos corporativas?
- [ ] ¿Cómo se resuelve el estado en memoria del motor frente al modelo de workers de la plantilla? (ver 7.2)

## 10. Diseño de agentes y herramientas

Los agentes se organizan en una jerarquía alineada con la estructura de la empresa: un orquestador recibe al Planner y delega en dos agentes, Analista y Planificador. El agente nunca confirma una escritura; solo el Planner aplica propuestas.

### 10.1 Jerarquía de agentes

| Agente | Rol | Familias de herramientas | Puede escribir |
| --- | --- | --- | --- |
| Orquestador | Único interlocutor del Planner por voz y chat; interpreta la intención, delega y consolida la respuesta | Navegación (solo por voz); invoca a Analista y Planificador | No |
| Analista | Responde preguntas sobre variables, competencia, forecast e inventario; genera dashboards y conclusiones | Consulta, Análisis, Visualización | No |
| Planificador | Traduce instrucciones y sugerencias en operaciones del motor; arma propuestas | Propuesta, Consulta (solo lectura) | Solo propuestas |

Encadenamiento: el Planificador puede pedir al Analista una evaluación (por ejemplo, viabilidad de una participación) antes de construir su propuesta. Los permisos se asignan por familia de herramientas y los agentes heredan la seguridad de datos del Planner.

### 10.2 Parámetros comunes

Todas las herramientas reciben un **contexto de planeación**: país(es), marca(s), mercado de la marca, tipo venta, rango de meses, versión o escenario. Toda respuesta incluye fuente, fecha de corte y versión de los datos.

### 10.3 Familia Consulta (Analista; Planificador en lectura)

| Herramienta | Entrada adicional | Devuelve |
| --- | --- | --- |
| `consultar_mercado` | nivel de agregación | Serie de mercado real y planeado |
| `consultar_competencia` | número de competidores, métrica | Participación y crecimiento por competidor |
| `consultar_variable` | variable (participación, evacuación, colocación, cobertura) | Serie real, plan y forecast |
| `consultar_forecast` | variable, versión de forecast | Serie de forecast con origen |
| `consultar_inventario` | — | Inventario en cliente real y días de inventario |
| `consultar_eventos` | tipo de evento | Llenados de piscina y otros eventos registrados |

### 10.4 Familia Análisis (Analista)

Cálculo determinístico en el backend; el modelo de lenguaje interpreta resultados pero no hace aritmética.

| Herramienta | Entrada adicional | Devuelve |
| --- | --- | --- |
| `analizar_tendencia` | variable, ventana | Crecimiento, tendencia y cambios relevantes |
| `analizar_competidores` | ventana | Ranking de competidores que ganan o pierden participación |
| `calcular_estacionalidad` | variable, años de historia | Curva mensual normalizada |
| `calcular_cobertura_historica` | ventana | Cobertura promedio y rango histórico |
| `evaluar_viabilidad` | participación propuesta | Semáforo de viabilidad con evidencia |
| `comparar_versiones` | versiones a comparar | Brechas absolutas y porcentuales |

Herramientas de explicabilidad del forecast:

| Herramienta | Entrada adicional | Devuelve |
| --- | --- | --- |
| `consultar_caracteristicas_forecast` | versión de forecast, variable | Modelo, ventana, crecimientos, estacionalidad, eventos, intervalos y error histórico |
| `explicar_forecast` | versión de forecast, variable | Explicación no técnica de los factores que llevaron al resultado, con su peso |
| `contrastar_plan_vs_supuestos` | cifra del Planner, versión de forecast | Supuestos que tendrían que cambiar (crecimiento, estacionalidad, eventos) para llegar a la cifra del Planner |

### 10.5 Familia Visualización (Analista)

| Herramienta | Entrada adicional | Devuelve |
| --- | --- | --- |
| `generar_grafico` | id de resultado de consulta o análisis, tipo de gráfico, título | Especificación de visualización renderizable (opción ECharts) |
| `componer_dashboard` | lista de especificaciones, conclusiones | Dashboard con gráficos y texto de conclusiones |

Regla: las visualizaciones solo se construyen a partir de resultados de herramientas, nunca con números escritos por el agente.

### 10.6 Familia Propuesta (Planificador)

Cada herramienta devuelve una **propuesta** con simulación del antes y el después por variable y nivel; el Planner la aprueba, ajusta o rechaza.

| Herramienta | Entrada adicional | Efecto propuesto |
| --- | --- | --- |
| `fijar_celdas` | variable, valores por mes | Fija valores mensuales |
| `fijar_restriccion` | variable, periodo (año, trimestre, resto de año), valor, método de distribución | Restricción repartida a meses |
| `redistribuir_marcas` | marcas foco y valores, total línea, método (peso histórico, forecast, personalizado) | Residual repartido entre marcas no foco |
| `distribuir_total` | nivel (línea, mercado, marca), total o crecimiento de mercado y evacuación, periodo, marcas o mercados congelados | Total repartido por el peso actual; SOM recalculado al mínimo nivel |
| `ajustar_gradual` | variable, mercado o marca, cifra de cierre del año | Meses que llegan de a poco a la cifra de diciembre, desde el último real o conservando la estacionalidad |
| `cambiar_modo_calculo` | variable a derivar | Cambia qué variable se calcula |
| `ajustar_cobertura` | valores por mes, justificación | Ajusta índice de cobertura |
| `registrar_evento` | tipo, nombre, fecha, monto | Registra llenado de piscina u otro evento |
| `aplicar_curva` | variable, curva | Cambia la curva mensual de una variable |

### 10.7 Ciclo de vida de una propuesta

Toda escritura originada por un agente recorre un ciclo de estados controlado; solo la acción explícita del Planner la lleva a **Aplicada**.

| Estado | Quién lo produce | Descripción |
| --- | --- | --- |
| Borrador | Planificador | Se crea con las operaciones del motor, el contexto de planeación, el razonamiento y los datos de soporte. |
| Simulada | Motor de cálculo | Se ejecuta sobre una copia aislada de la versión; se calcula el antes y el después de todas las variables y niveles afectados, y se validan restricciones. |
| Inválida | Motor de cálculo | La simulación detectó contradicciones (por ejemplo, marcas foco que superan el total línea); vuelve al agente con el detalle. |
| Pendiente de revisión | Sistema | Se presenta al Planner con resumen hablado, tabla de impactos y gráfico de cambios. |
| Ajustada | Planner | El Planner modifica valores o método (en la interfaz o por voz) y se vuelve a simular. |
| Aprobada | Planner | El Planner acepta todo o parte de la propuesta (aprobación parcial por marca, mes o variable). |
| Rechazada | Planner | Se descarta con motivo opcional, que alimenta el aprendizaje de sugerencias. |
| Obsoleta | Sistema | La versión base cambió después de la simulación (otro usuario u otra propuesta); se exige volver a simular. |
| Aplicada | Sistema | Se escribe en la versión de plan de forma atómica y queda en auditoría. |
| Revertida | Planner | Se deshace una propuesta aplicada, restaurando los valores anteriores. |

```mermaid
stateDiagram-v2
    [*] --> Borrador
    Borrador --> Simulada
    Simulada --> Invalida: contradicciones
    Invalida --> Borrador: el agente corrige
    Simulada --> PendienteRevision
    PendienteRevision --> Ajustada: Planner modifica
    Ajustada --> Simulada
    PendienteRevision --> Aprobada
    PendienteRevision --> Rechazada
    PendienteRevision --> Obsoleta: cambió la versión base
    Obsoleta --> Simulada
    Aprobada --> Aplicada
    Aplicada --> Revertida
    Rechazada --> [*]
    Revertida --> [*]
```

**Reglas del ciclo:**

- Cada propuesta guarda la marca de la versión base sobre la que se simuló; si al aprobar no coincide, pasa a Obsoleta (control de concurrencia optimista).
- La aplicación es atómica: se escriben todas las celdas aprobadas o ninguna.
- Las propuestas pendientes expiran al cierre del periodo de planeación.
- Una instrucción por voz que modifica cifras siempre requiere confirmación explícita del Planner (verbal o en pantalla) antes de aplicar.
- Varias propuestas pendientes sobre las mismas celdas se muestran como conflicto y el Planner elige cuál prevalece.

**Registro de auditoría por propuesta:** id, agente y herramienta de origen, instrucción del Planner (texto o transcripción), operaciones, datos de soporte con fuente y fecha de corte, resultado de simulación, decisión, usuario que aprobó, valores anteriores y nuevos, y marcas de tiempo de cada transición.

### 10.8 Familia Navegación (Orquestador)

| Herramienta | Entrada adicional | Devuelve |
| --- | --- | --- |
| `navegar` | pantalla, filtros y controles de la vista nombrados | Pantalla a abrir, controles y filtros validados contra los datos y el rol, o la pregunta que falta |

Regla: solo se ofrece cuando el mensaje llega por voz. No cambia el plan, no guarda y no descarta: con cambios sin guardar decide el Planner en la pantalla.

## 11. Modelo de datos

Esquema estrella con dos granos de hechos de plan: el mercado se almacena una sola vez por país × mercado × tipo venta × mes, y las variables de marca por país × marca × tipo venta × mes. Una marca pertenece a un único mercado; un mercado contiene una o varias marcas.

> Implementación en la plantilla: tablas en SQL Server en Azure creadas solo con revisiones de Alembic (skill `migraciones-alembic`) y modeladas con el skill `modelo-analitico`. Nunca `create_all()`.

### 11.1 Dimensiones

| Dimensión | Llave | Atributos principales |
| --- | --- | --- |
| `dim_pais` | `id_pais` | código, nombre, moneda |
| `dim_mercado` | `id_mercado` | código, nombre, categoría |
| `dim_marca` | `id_marca` | código, nombre, línea, `id_mercado` (único), `es_tq` |
| `dim_tipo_venta` | `id_tipo_venta` | código, nombre |
| `dim_mes` | `id_mes` | año, mes, trimestre, estado por país (abierto o cerrado) |
| `dim_version` | `id_version` | tipo (plan, forecast, real), escenario, estado (borrador, aprobada, congelada), fecha |

### 11.2 Hechos de plan

**`fact_plan_mercado`** — grano: versión × país × mercado × tipo venta × mes.

| Columna | Descripción |
| --- | --- |
| `valor_mercado` | Tamaño del mercado |
| `estado_mercado` | Fijado o calculado |
| `id_restriccion_origen` | Restricción que generó el valor, si aplica |

**`fact_plan_marca`** — grano: versión × país × marca × tipo venta × mes.

| Columna | Descripción |
| --- | --- |
| `participacion` | Participación de la marca en su mercado |
| `evacuacion` | Mercado × participación |
| `cobertura` | Índice de cobertura |
| `colocacion` | Resultado de evacuación y cobertura |
| `inventario_proyectado` | Inventario en cliente al cierre del mes |
| `dias_inventario` | Días de inventario proyectados |
| `estado_participacion`, `estado_evacuacion`, `estado_cobertura`, `estado_colocacion` | Fijado o calculado por variable |
| `modo_calculo` | Variable derivada entre participación y evacuación |

Reglas de integridad: el mercado de una marca se lee siempre de `fact_plan_mercado` por su `id_mercado`; la suma de participaciones de las marcas TQ de un mercado no supera 100 %.

### 11.3 Restricciones y distribución

**`plan_restriccion`** — cifras definidas por encima del grano.

| Columna | Descripción |
| --- | --- |
| `id_restriccion` | Llave |
| `id_version` | Versión |
| `variable` | Mercado, participación, evacuación, cobertura o colocación |
| `alcance` | País(es), marca(s) o mercado, tipo venta |
| `periodo` | Año, trimestre, resto de año o mes |
| `valor` | Cifra objetivo |
| `metodo_distribucion` | Estacionalidad histórica, forecast, partes iguales, peso histórico o personalizado |
| `id_curva` | Curva personalizada, si aplica |
| `prioridad` | Orden de resolución entre restricciones |

**`plan_curva`** — curvas mensuales personalizadas por variable (`id_curva`, mes, peso).

### 11.4 Hechos de soporte

| Tabla | Grano | Origen |
| --- | --- | --- |
| `fact_real_mercado` | país × mercado × tipo venta × mes | DWH |
| `fact_real_marca` | país × marca × tipo venta × mes (incluye competidores) | DWH |
| `fact_inventario_cliente` | país × marca × tipo venta × mes | DWH |
| `fact_forecast` | versión de forecast × mismo grano que el plan × variable | Pipeline de forecast o agentes |
| `plan_evento` | evento × alcance × mes (llenados de piscina y otros) | Planner o agente |

### 11.5 Gobierno

| Tabla | Contenido |
| --- | --- |
| `propuesta` | id, estado, agente, herramienta, instrucción, versión base, soporte, timestamps por transición |
| `propuesta_operacion` | Operaciones del motor que componen la propuesta |
| `propuesta_impacto` | Antes y después por celda afectada |
| `auditoria_cambio` | Usuario o agente, celda, valor anterior y nuevo, método, justificación, fecha |

### 11.6 Características del forecast

**`forecast_caracteristica`** — una fila por versión de forecast × variable × alcance (país, marca o mercado, tipo venta).

| Columna | Descripción |
| --- | --- |
| `id_version_forecast` | Versión de forecast |
| `modelo` | Método o algoritmo usado |
| `ventana_inicio`, `ventana_fin` | Historia usada para entrenar |
| `crecimiento_historico` | Crecimientos considerados (anual y por periodo) |
| `tendencia` | Componente de tendencia estimado |
| `estacionalidad` | Curva estacional estimada |
| `eventos_considerados` | Eventos incluidos o excluidos (llenados de piscina, atípicos) |
| `intervalo_inferior`, `intervalo_superior` | Intervalo de confianza |
| `error_backtest` | Error histórico del modelo |
| `fecha_ejecucion` | Cuándo se generó |

**`forecast_factor`** — descomposición del resultado por factor (`id_version_forecast`, alcance, mes, factor, contribución), usada para la explicación no técnica.

## 12. Principios de experiencia de usuario (regla de oro)

La experiencia de usuario es el atributo que más debe destacar la aplicación: los usuarios castigan con fuerza los tiempos de respuesta lentos y la dificultad para encontrar las cosas en las soluciones actuales. Ante un conflicto de diseño, gana la opción más simple y rápida para el Planner.

### 12.1 Principios

1. **Velocidad percibida inmediata:** toda acción responde visualmente al instante; los recálculos largos muestran progreso y nunca bloquean la pantalla.
2. **Encontrar sin buscar:** búsqueda universal (marca, mercado, país, versión, dashboard) desde cualquier pantalla y por voz, que también abre pantallas y aplica filtros (RF-45); el contexto de planeación siempre visible.
3. **Un solo lugar de trabajo:** cuadrícula, conversación y dashboards conviven en la misma pantalla, sin saltar entre módulos.
4. **Mínimo de clics:** las tareas frecuentes (fijar una cifra, ver plan vs. forecast, aprobar una propuesta) en uno o dos pasos.
5. **Lenguaje de negocio:** etiquetas, mensajes y explicaciones en los términos del Planner, sin jerga técnica.
6. **Deshacer siempre:** cualquier cambio se puede deshacer o revertir sin miedo.
7. **Retomar donde quedó:** la aplicación recuerda el último contexto, filtros y dashboards de cada usuario.

### 12.2 Metas de respuesta

| Interacción | Meta (por validar en PoC) |
| --- | --- |
| Respuesta visual a una edición | < 100 ms |
| Recálculo de una marca–país completa | < 2 s |
| Carga de la cuadrícula de planeación | < 2 s |
| Búsqueda universal | < 500 ms |
| Primer contenido de una respuesta conversacional | < 3 s |
| Dashboard generado por agente | < 8 s, con avance visible |

### 12.3 Validación con usuarios

- Pruebas de usabilidad con Planners reales en cada iteración, midiendo tiempo por tarea y tasa de éxito.
- Telemetría de tiempos de respuesta y de rutas de navegación en producción.
- Encuesta breve de satisfacción al cierre de cada ciclo de planeación.
