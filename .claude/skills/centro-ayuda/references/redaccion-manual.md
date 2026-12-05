# Cómo se redacta el Centro de Ayuda

El lector es un usuario de negocio con la aplicación abierta en otra pestaña. Quiere entender una cifra o terminar una tarea. No conoce
la especificación ni le importa cómo está construida la aplicación.

## Tono

- Se trata al lector de **usted**, con verbos en imperativo: "Elija el período", "Haga clic en **Confirmar**".
- Frases cortas, una acción por paso.
- Botones, menús, filtros y columnas van **en negrita y exactamente como aparecen en pantalla**.
- Se dice lo que el usuario ve, no cómo funciona por dentro:

  | No escribir | Escribir |
  |---|---|
  | modal, diálogo | ventana |
  | toast, snackbar | mensaje |
  | endpoint, API, request, backend, Parquet | (no se menciona) |
  | `PAN-01`, `IND-02`, `RN-03`, `CA-01-04` | (no se muestran; la traza va en `data-pan`) |
  | dropdown, select | lista desplegable |
  | KPI | indicador |
  | 403, Access Denied | "No tiene permiso para esta pantalla" |

## Estructura de cada pantalla

1. **Título:** el `nombre` del `PAN`.
2. **Disponible para:** sus `roles`, enlazados a su sección.
3. **Qué pregunta responde / Qué tarea resuelve:** el **Objetivo** del `PAN`, en palabras del usuario.
4. **Cómo llegar:** el camino en el menú, en `<span class="ruta">Menú › Opción</span>`.
5. **Una `<h3>` por sección:**
   - Qué ve, con su captura.
   - En procesos, el **paso a paso** desde **Qué puede hacer**, con una captura donde el usuario necesite ubicar algo.
   - Los **filtros**: cómo se eligen, qué pasa si no elige nada (el valor predeterminado) y qué cambian.
   - Los **indicadores** que muestra: qué mide (la definición del `IND`), cómo leerlo y qué significan los colores (sus umbrales).
6. **Mensajes que puede ver:** salen de **Si falla** y de los `CA` con rechazo: el texto exacto en pantalla, qué significa y qué hacer.
7. **Tenga en cuenta:** las `RN` que el usuario debe conocer, dichas como consecuencia práctica. Por ejemplo: "sin presupuesto
   cargado, el cumplimiento dice *Sin presupuesto*". Las `RN [técnica]` no van.
8. **Esta pantalla no…:** lo de "Lo que no hace" que el usuario podría esperar.
9. **Si su rol es …:** una nota cuando otro rol ve menos o puede hacer menos.

## De la especificación al manual

| En la especificación | En el manual |
|---|---|
| Objetivo del `PAN` | Qué pregunta responde / Qué tarea resuelve |
| `roles` del `PAN` | Disponible para, `data-roles` |
| Qué ve | Texto de la sección y su captura |
| Qué puede hacer | Paso a paso |
| Filtros con valor predeterminado | Tabla de filtros |
| Definición y «Cómo leerlo» del `IND` | Tabla de indicadores |
| Umbrales del `IND` | Colores, con su semáforo |
| Si falla, `CA` de rechazo | Mensajes que puede ver |
| `RN` | Tenga en cuenta |
| Lo que no hace | Esta pantalla no… |
| Origen y frecuencia del `MOD` | Anexo «De dónde salen los datos» |
| Glosario del README | Anexo «Glosario» |

## Capturas

- Solo con los datos de demo o con respuestas interceptadas sintéticas. Si algo parece real (un nombre de persona, un NIT, un
  correo), no se usa.
- El elemento que explica el paso va resaltado y el pie de figura dice dónde está: "El botón **Confirmar**, abajo a la derecha".
- El texto alternativo (`alt`) describe la captura para quien no la ve: pantalla y elemento resaltado.
- Las secciones se recortan a su contenedor (`recorte` = su **Captura**).
