# Formato de `contenido.json` (textos que redacta el agente)

`armar_reporte.js` lee `<salida>/contenido.json`. Todo es opcional: lo que falta se completa desde la especificación y queda listado en `datos/armado.json → automatico` para que lo reemplaces. `node scripts/armar_reporte.js --salida <carpeta> --esqueleto` crea el archivo con un bloque vacío por módulo. Ejemplo completo y genérico: [`assets/contenido.ejemplo.json`](../assets/contenido.ejemplo.json).

## Reglas de escritura

- **Texto, no HTML.** Se permite Markdown en línea mínimo: `**negrita**`, `*cursiva*` y `` `código` ``. Todo lo demás se escapa (no se puede inyectar HTML ni scripts).
- **Referencias (`refs`)** se convierten en chips enlazados:
  - `"PAN-01-S2"`, `"RN-04"`, `"IND-02"`, `"PAN-01-NH1"` → la fila de ese ID (primero en el mismo módulo; si no, el primer módulo que lo tenga).
  - `"RN-04@MOD-01"` → fuerza el módulo (id del área de negocio o del PAN).
  - `"#tabla-<nombre>"` → la tarjeta de una tabla del modelo de datos.
  - `"@arquitectura"`, `"@integraciones"` → enlace a una página; `"#arq-mod-<id>"` → cualquier ancla del reporte.
  - Una referencia sin destino se muestra como texto y se avisa en consola: corrígela.
- **Mermaid** va como texto en `mermaid` (con `\n` entre líneas). Respeta [diagramas-mermaid.md](diagramas-mermaid.md); el armado avisa si un nodo tiene más de 3 hijos.
- **IDs de módulo** = id del **área de negocio** (`datos/resumen.json → areas.areas[].id`, fijadas en `ajustes.json → areas`). Por defecto el id del área es el del MOD (`MOD-01`). Si un área agrupa varios PAN, `modulos.<área>` lleva el texto del área entera; `modulos.<PAN>` sigue valiendo como respaldo por PAN mientras el área no traiga `requerimientos` (ver [contenido-secciones.md](contenido-secciones.md#4-página-de-módulo-dos-vistas)). El nombre visible sale de `modulos.<área>.nombre` o, si no lo trae, de `ajustes.json → areas.<área>.nombre`.

## Esquema

```jsonc
{
  "proyecto": { "nombre": "Nombre visible del sistema", "subtitulo": "Reporte ejecutivo" },
  "dashboard": { "intro": "1–2 frases bajo el título del panel" },
  "modulos": {
    "<id-área>": {
      "nombre": "Nombre legible (menú, título, tarjeta)",
      "sintesis": "Una oración para la tarjeta del panel",
      "proposito": "2–4 frases: qué hace el módulo",
      "actores": ["Coordinador", "Proceso automático nocturno", "Administrador (rol Org.Sistema.Admin)"],
      "requerimientos": [
        {
          "titulo": "Nombre en lenguaje natural",
          "requerimiento": "1–3 frases",
          "reglas": ["regla reformulada", "otra"],
          "criterio": "condición verificable",
          "gherkin": { "dado": "…", "cuando": "…", "entonces": "…" },   // los tres o ninguno
          "refs": ["PAN-01-S1", "PAN-01-S2", "RN-03"]
        }
      ],
      "dependencias": "Prosa: qué módulos usa y para qué",
      "flujo": { "titulo": "opcional", "mermaid": "flowchart TD\n  S0[...] --> F01[... PAN-01-S1]" },
      "riesgos": ["hallazgo de riesgo con su evidencia"],
      "notas": ["viñetas extra para la nota metodológica de la vista técnica"]
    }
  },
  "arquitectura": {
    "intro": "…", "general": "cómo leer el diagrama general", "conexiones": "qué destaca de las conexiones",
    "patrones_intro": "opcional: reemplaza el párrafo que presenta los patrones",
    "patrones": { "<id de resumen.json → patrones>": "En este sistema: qué significa ese patrón aquí, con lo que respalda la evidencia" },
    "promocion": "cómo avanzan los cambios entre ambientes (solo si consta en la documentación)",
    "integraciones": { "<id de resumen.json → integraciones>": { "nombre": "opcional", "rol": "opcional",
      "flujos": [{ "sentido": "sale|entra", "modulo": "opcional (nombre del módulo)", "que": "datos de negocio que viajan", "como": "protocolo · formato · autenticación · verbo y ruta (opcional: si falta se conserva el automático)", "cuando": "disparador o frecuencia" }] } }
  },
  "diagramas": [
    { "grupo": "Secuencias", "titulo": "…", "texto": "cómo leerlo", "mermaid": "sequenceDiagram\n…", "fuente": "PAN-02-S1, INT-02", "id": "opcional" }
  ],
  "paginas": {
    "usuarios-roles": PAGINA, "integraciones": PAGINA, "infraestructura": PAGINA, "operacion": PAGINA, "conclusiones": PAGINA
  }
}
```

`PAGINA` (mismo formato para las cinco páginas transversales; cada una abre en Resumen ejecutivo y tiene su vista técnica):

```jsonc
{
  "titulo": "opcional: reemplaza el título por defecto",
  "resumen": {
    "proposito_titulo": "¿Con qué se conecta este sistema?",
    "proposito": "2–4 frases",
    "tarjetas": [ { "titulo": "…", "campos": [["PARA QUÉ SE USA", "…"], ["QUÉ TAN SEGUIDO SE USA", "…"]], "refs": ["PAN-02-S1"] } ],
    "stack": [["Backend", "…"], ["Frontend", "…"], ["Base de datos", "…"]],          // solo infraestructura
    "avisos": [ { "tipo": "nota|riesgo|alerta|advertencia", "id": "ops-sin-doc", "titulo": "…", "texto": "…", "items": ["…"], "refs": ["PAN-01-NH1"] } ],
    "diagramas": [ { "titulo": "…", "texto": "…", "mermaid": "flowchart LR\n…", "fuente": "…" } ]
  },
  "tecnica": {
    "meta": "N sistemas externos · M endpoints",
    "nota": ["qué se confirmó", "qué quedó sin confirmar", "qué se omitió por sensible"],
    "pestanas": [ { "titulo": "APIs expuestas", "tarjetas": [ { "titulo": "…", "campos": [["Método y ruta", "`GET /api/x`"]], "refs": ["PAN-01-S3"] } ] } ],
    "tablas": [ { "titulo": "Matriz de permisos", "columnas": ["Rol", "Permiso o acción", "Módulo", "Origen", "Dónde se asigna"], "filas": [["…", "…", "…", "…", "…"]] } ]
  }
}
```

Campos de cada página: ver [contenido-secciones.md](contenido-secciones.md), secciones 7 a 12. Una página transversal sin contenido no se genera, salvo Infraestructura (stack desde los manifiestos) y Conclusiones (síntesis con cifras): esas dos salen automáticas y debes reemplazarlas.
