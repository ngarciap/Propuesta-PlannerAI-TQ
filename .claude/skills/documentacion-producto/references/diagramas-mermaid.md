# Diagramas Mermaid que escribe el agente

Los diagramas de arquitectura son SVG generados (ver [arquitectura-diagramas.md](arquitectura-diagramas.md)). En Mermaid quedan los que exigen entender el negocio: el flujo de cada módulo, las secuencias, el ciclo de vida y las integraciones. El modelo general de datos y el diagrama de infraestructura (cuando hay datos suficientes) los genera el script.

## Catálogo

| Tipo | Uso | Dónde va (`contenido.json`) |
|---|---|---|
| `flowchart TD` | Flujo principal de cada módulo — obligatorio | `modulos.<id>.flujo.mermaid` |
| `sequenceDiagram` | Un flujo con 2+ participantes en el tiempo (usuario, frontend, backend, sistema externo, BD) | `diagramas[]` con `grupo: "Secuencias"` |
| `stateDiagram-v2` | Ciclo de vida de la entidad central | `diagramas[]`, `grupo: "Ciclo de vida"` |
| `flowchart LR` | Integraciones externas (el de despliegue lo genera el script con la evidencia) | `diagramas[]` o `paginas.<p>.resumen.diagramas` |

Cada diagrama lleva un párrafo (`texto`) que explica qué muestra y cómo leerlo; un diagrama sin texto es ruido para el lector ejecutivo.

## Reglas de sintaxis (cada una corresponde a un fallo real)

1. Sin tildes ni `ñ` en etiquetas de nodo (`descripcion`, `numero`). El párrafo sí lleva ortografía correcta.
2. Prohibidos dentro de una etiqueta de nodo: `( ) [ ] { } " ' : ; # < > |` y saltos de línea. Para citar un ID, yuxtapón: `Consultar catalogo RN-010`.
3. IDs de nodo cortos y ASCII sin espacios: `S0`, `F01`, `D1`.
4. Etiquetas de flecha `-->|Si|` / `-- Si -->` (sin tilde); una sola forma por diagrama.
5. Decisiones con llaves y dos o más salidas etiquetadas: `D1{Supera el cupo RN-001}`.
6. `subgraph ID_ASCII … end`; estilos con `classDef` y `:::clase` usando solo colores de la paleta (`classDef main fill:#0046AD,color:#ffffff,stroke:#0046AD`; externos `stroke-dasharray: 4 4`).
7. Un diagrama por bloque; etiquetas de ~43 caracteres (nunca más de 55): el detalle va en el párrafo o en la tarjeta.
8. `sequenceDiagram`: los alias de `participant` sí admiten tildes y paréntesis; `->>` llamada, `-->>` respuesta, `alt/else/end` para ramas.
9. `stateDiagram-v2`: estados en `PascalCase`, transición tras dos puntos, empieza con `[*] --> Estado`.

## Topología del flujo de módulo (obligatoria)

| Métrica | Valor |
|---|---|
| Hijos directos de un nodo que no es decisión (incluida la raíz) | **máx. 3** |
| Profundidad típica raíz → hoja | 4 a 7 niveles |
| Nodos totales | 25–45 |
| Proporción ancho/alto si el diagrama pasa de 1500 px | ≤ 2,2 |

Cómo decidir, sección por sección: si ocurre **después** de otra, encadénala (`F02 --> F03`, da profundidad); si es **hermana** de otras de una misma tarea (crear/editar/eliminar), cuélgalas de un nodo intermedio sin ID (`Admin[Administrar catalogo]`); solo si no es ninguna, cuélgala de la raíz (hasta 3). Más de ~10 secciones sin poder respetar el máximo → parte el diagrama en dos. Cada decisión termina en desenlaces concretos de negocio («Cambios rechazados sin guardar nada»), nunca en una hoja genérica repetida («Resultado registrado»); desenlaces equivalentes convergen en un solo nodo. Reserva los rombos para las 2–3 reglas que de verdad bifurcan.

`armar_reporte.js` avisa en consola si un flujo tiene un nodo con más de 3 hijos; `verificar-navegador.mjs` comprueba que todos se dibujan sin error de sintaxis.

### Ejemplo canónico (10 pasos, raíz con 3 hijos, 6 niveles; los IDs son ilustrativos)

```
flowchart TD
    Start[Usuario ingresa al modulo de parametros] --> F01[Consultar catalogo de parametros PAN-03-S1]
    F01 --> D1{Parametro marcado como protegido}
    D1 -- Si --> F01b[Se excluye del listado]
    D1 -- No --> F02[Ver valores del parametro PAN-03-S2]
    F02 --> F03[Editar valores en la grilla PAN-03-S3]
    F03 --> D2{Valores duplicados por llave}
    D2 -- Si --> F03err[Cambios rechazados sin guardar nada]
    D2 -- No --> F03ok[Cambios guardados]
    F02 --> F04[Eliminar valores seleccionados PAN-03-S4]
    F02 --> F05[Cargar valores desde archivo PAN-03-S5]
    Start --> Admin[Administrar catalogo maestro]
    Admin --> F06[Crear parametro PAN-03-S6]
    Admin --> F07[Actualizar parametro PAN-03-S7]
    Admin --> F08[Eliminar parametro PAN-03-S8]
    F06 --> D5{Nombre unico y al menos una columna}
    F07 --> D5
    D5 -- No --> AdminErr[Operacion rechazada sin aplicar cambios]
    D5 -- Si --> AdminOk[Cambios aplicados al catalogo]
    Start --> F10[Actualizar festivos automaticamente PAN-03-S9]
    F10 --> D6{Corresponde al parametro de festivos}
    D6 -- No --> F10err[Error controlado sin llamar al servicio externo]
    D6 -- Si --> F10ok[Valores reemplazados con los festivos del anio]
```

### Ejemplo de secuencia

```
sequenceDiagram
  participant Ext as Sistema externo
  participant Cola as Cola de espera (staging)
  participant Proc as Procesador automático
  participant BD as Base de datos
  Ext->>Cola: Envía un registro nuevo o una actualización
  Cola->>Proc: Dispara el procesamiento si no hay otro en curso
  alt El registro ya está en un estado final
    Proc->>BD: Archiva directo al histórico
  else Continúa el flujo
    Proc->>BD: Crea o actualiza el registro
  end
```

## Cobertura de secuencias

**Regla**: un diagrama de secuencia por cada secuencia (flujo de negocio con 2 o más actores o módulos); si hay más de 10, los 10 más importantes. No los eliges tú: `extraer.js` calcula las candidatas (secciones de un PAN que reúnen 2 o más participantes entre roles, otros PAN citados y sistemas externos, sin consultas ni filtros de solo lectura; las secciones con los mismos participantes en un PAN cuentan como una), las puntúa (módulos y sistemas externos que cruza, actores, criticidad) y deja en `resumen.json → secuencias` el total, la cantidad `requeridas` (= mín(candidatas, 10)), el `criterio` y las `seleccionadas`. Redacta exactamente una por cada seleccionada, con las FUNC que lista (`scripts/consultar_spec.js --func ...` imprime solo lo necesario), cada una con su título, su párrafo de lectura y su `fuente`. No menciones el límite de 10 en el reporte salvo para explicar el criterio en la nota de Diagramas cuando hay más candidatas que las dibujadas.
