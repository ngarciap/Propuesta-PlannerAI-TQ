# Formato del guion

`planificar.mjs` escribe un guion base por video en `Recursos/Videos/guiones/<video>.json`. El agente lo completa: `narracion` de cada
escena y `acciones` de las escenas de pantalla. Los demás campos salen de la especificación y no se editan a mano salvo para corregir un
vacío que se reporta.

```json
{
  "video": "rol-administrador",
  "tipo": "rol",
  "titulo": "Plantilla Visualización para el rol Administrador",
  "sistema": "Plantilla Visualización",
  "rol": "ADMIN",
  "pans": ["PAN-01"],
  "alcance": ["PAN-01-S1", "PAN-01-S2"],
  "escenas": [
    { "id": "intro", "tipo": "telon", "titulo": "…", "subtitulo": "…", "semillas": ["…"], "narracion": "…" },
    { "id": "PAN-01-S1", "tipo": "pantalla", "rol": "ADMIN", "ruta": "/ventas/tablero", "captura": "ventas-filtros",
      "titulo": "Tablero de ventas · Filtros", "cubre": ["PAN-01-S1"],
      "acciones": [{ "seleccionar": ["ventas-filtro-linea", "Vitaminas"] }, { "esperar": "ventas-tabla-marcas" }],
      "sugerencias": ["Línea → marca: selección múltiple…"], "semillas": ["Qué ve: …", "Cómo leer «Venta neta»: …"],
      "narracion": "…" },
    { "id": "cierre", "tipo": "telon", "titulo": "…", "subtitulo": "frase de cierre", "semillas": [], "narracion": "…" }
  ]
}
```

| Campo | Qué es |
|---|---|
| `video` | Nombre del MP4: `00-general`, `rol-<rol>`, `rol-<rol>-pan-NN` (si el rol no cabe en 5 min) o `proceso-<id>` |
| `tipo` | `general`, `rol` o `proceso`: fija el límite de duración (6, 5 y 5 min) y qué exige `verificar.py` |
| `rol` | Clave de `ROLES` en `src/auth/roles.ts` (`ADMIN`, `USER`…). En un video de rol, todas sus escenas de pantalla usan ese rol |
| `pans`, `alcance` | Los `PAN` del video y lo que debe tener escena: el `PAN` en el general, sus secciones (`PAN-NN-Sk`) en uno de rol, los pasos en uno de proceso |
| `escenas[].tipo` | `telon` (intro y cierre: logo, `titulo` y `subtitulo`; el de `id: "cierre"` va sobre fondo de color) o `pantalla` |
| `ruta` | Ruta del `PAN`. Si la escena anterior ya está en esa ruta, no se recarga (las acciones previas siguen a la vista); `"recargar": true` la abre de nuevo |
| `captura` | `data-testid` de la sección (campo **Captura:** del `PAN`): se espera visible, se resalta y recibe el zoom |
| `cubre` | Las secciones o `PAN` que la escena explica, para la cobertura |
| `acciones` | Gestos reales, en orden, después del zoom: `{ "clic": id }`, `{ "escribir": [id, texto] }`, `{ "seleccionar": [id, valor] }`, `{ "subir": [id, archivo] }` (el `input` de archivo y la ruta desde la raíz del repositorio, en `<Proyecto>.WEB/tests/e2e/datos/`), `{ "esperar": id }`. Todo `id` es un `data-testid`; tras cada una se espera que ningún visual diga `data-estado="cargando"` ni `aria-busy="true"` |
| `sugerencias` | Lo que «Filtros» y «Qué puede hacer» dicen que se puede hacer: se traduce a `acciones` buscando los `data-testid` en el código de la pantalla |
| `semillas` | Objetivo, Qué ve, Cómo leerlo de cada `IND` y Si falla: el material de la narración |
| `zoom`, `zoom_max` | `false` apaga el zoom de la escena (la sección ya ocupa casi toda la pantalla); `zoom_max` cambia el tope de 1,5 |
| `interceptar` | `[{ "url": "**/api/…", "json": "respuestas/x.json" }]`: responde a esa URL con un `ApiResponse` sintético (ruta relativa al guion), para lo que en `BACK_MOCK` no responde |

## Reglas del guion

- Una escena por sección del alcance. Una sección larga puede ir en dos escenas con el mismo `cubre` e `id` distinto.
- Cada escena con `acciones` deja la pantalla en un estado que la siguiente espera; si no, `"recargar": true`.
- En un proceso, cada paso usa el rol que lo hace. Todos los roles del video leen y escriben la misma base sintética (se genera una vez
  por video), así que lo que escribe un paso se ve en el siguiente.
- Al regenerar el plan, `planificar.mjs` no toca un guion existente: lista las escenas que faltan o sobran y los cambios de `ruta`,
  `captura` o `rol`. Aplica tú esas diferencias y explícalas en el informe.
