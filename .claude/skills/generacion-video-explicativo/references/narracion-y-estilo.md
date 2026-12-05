# Narración y estilo

La narración se escribe para ser **escuchada** por un usuario de negocio. Sale de las `semillas` del guion (la especificación) y de lo
que se ve en pantalla; nada más.

## Registro

Natural y sin tecnicismos, pero corporativo, formal y elegante: una persona de la empresa que presenta su aplicación con seguridad.

| Regla | Sí | No |
|---|---|---|
| Se trata a quien mira de **usted**, como el Centro de Ayuda (`centro-ayuda/references/redaccion-manual.md`) y la aplicación | «Elija el período y la tabla se actualiza.» | «Eliges el período…», «Se procede a seleccionar el período.» |
| Frases de 8 a 22 palabras, una idea cada una, terminadas en punto | «Aquí ve la venta del mes.» | Frases encadenadas con «y luego… y después…» |
| Nombres de pantallas y botones tal como aparecen | «el botón Ejecutar Todo» | «el botón de ejecución» |
| Lo que la persona ve y logra, no cómo está construido | «La tarjeta le dice si el servicio responde.» | «El endpoint devuelve 200.» |
| Sin relleno ni tono vendedor | «Aquí define el alcance.» | «Como podemos ver…», «¡Súper fácil!» |
| Ritmo variado: una frase larga, una corta | «Un clic y listo.» | Diez frases del mismo largo |
| Exclamaciones medidas: el gancho, el cierre y como mucho una más | — | — |
| Números de cantidad en palabras | «quince días» | «15 días» (salvo cifras que se leen en pantalla) |

Nunca: IDs (`PAN-01`, `RN-03`, `IND-02`), rutas, `data-testid`, «endpoint», «modal», nombres de roles técnicos (`ERPTQ.…`), tablas,
tokens ni datos que parezcan personales.

## Nada de metainformación

El video habla solo de la aplicación. Nunca dice, ni en voz ni en pantalla: dónde está el video o los demás («en el siguiente video»),
cómo se hizo (la skill, una IA, el guion, los subtítulos), nombres de archivos, carpetas ni formatos. Eso va en el informe del chat.

## Solo lo verificable

Toda afirmación sale de un `PAN` o `MOD` en `desa` u `operativo` (las `semillas`) o de lo que la pantalla muestra al grabar. Sin cifras,
plazos, ahorros ni comparativos «antes y después» que no estén escritos. Si una sección no tiene de qué hablar, se narra lo que se ve y
se reporta el vacío. Las cifras que se nombran son las que muestran los datos sintéticos de la grabación.

## Arco de cada video

| Video | Escenas |
|---|---|
| General | `intro`: gancho y qué es la aplicación en una o dos frases, para quién es (los roles, una frase cada uno). Una escena breve por `PAN` (10 a 20 s): para qué sirve y cómo se ve. `cierre`. Hasta 6 min. |
| Rol | `intro`: la tarea central del rol y qué es la aplicación en una frase («Como Administrador, …»). Una escena por sección de cada `PAN` del rol. `cierre`. Sin contexto ni problema: eso es del general. Hasta 5 min. |
| Proceso | `intro`: qué se logra al final del proceso. Un paso por escena, en orden, diciendo quién lo hace («Primero, el Administrador carga…; luego, el Usuario lo ve en el tablero»). `cierre`. Hasta 5 min. |

## Escena de pantalla

Una frase de contexto, una frase por acción visible y una de beneficio, en el orden en que ocurren en pantalla:

```
«En la tabla de marcas ve la venta contra el presupuesto.»       ← zoom a la sección
«Elija la línea Vitaminas y la tabla se actualiza.»              ← la acción real
«Así sabe qué marca explica la diferencia.»
```

- Lo que cambia o escribe datos se hace de verdad (en `localhost`, con datos sintéticos) y se narra lo que ocurre: el resumen que aparece,
  el mensaje, la fila nueva. Nada de «aquí se podría guardar».
- «Cómo leerlo» de cada `IND` se dice con las palabras del negocio. «Si falla» se dice como qué hacer, no como un error técnico.
- Escena de más de 40 s → divídela en dos (dos escenas con el mismo `cubre`).

## Gancho y cierre

Se escriben al final, cuando ya sabes qué muestra el video.

- **Gancho** (≤ 18 palabras): la pregunta del día a día («¿Cómo va la venta del mes frente al presupuesto?»), la escena concreta
  («Empieza el mes y necesita cargar el presupuesto.») o el resultado («Del archivo al tablero, en un solo paso.»). Nunca abrir con
  «Bienvenido a…» ni con una pregunta corta de sí o no.
- **Cierre** (2 o 3 frases): el beneficio en tres verbos o una idea, la respuesta al gancho si fue una pregunta, y una frase breve y
  memorable. Nunca «gracias por ver», «eso es todo» ni referencias a otros videos. El `subtitulo` del telón de cierre es esa frase.

## Voz

- **Salomé** (`es-CO-SalomeNeural`); si no responde, **Emma** (`en-US-EmmaMultilingualNeural`) para todo el video, nunca mezcladas. Otra
  voz solo si el usuario la pide.
- `voz.py` deletrea las siglas de 2 a 6 mayúsculas («PDA» → «pe de a»; «TQ» → «te cu») salvo `ERP` y `OK`. Los subtítulos conservan el
  texto original. Una sigla que deba leerse como palabra se escribe en minúsculas o con su nombre.
- La puntuación marca las pausas: el punto deja un respiro y cada frase es un subtítulo. Evita los dos puntos dentro de una frase si no
  quieres una pausa.
- El texto viaja al servicio en línea de Microsoft Edge: solo narración, nunca datos reales.

## Imagen y sonido

Lo aplican los scripts; no se configura por proyecto.

| Qué | Estándar |
|---|---|
| Formato | 1920×1080, 25 fps, H.264 + AAC, subtítulos como pista y `.srt` al lado |
| Logo | Siempre: grande en el telón de intro (a color, fondo blanco) y en el de cierre (blanco, fondo 293 C → cian); en las escenas de pantalla, la capa arriba a la izquierda (versión blanca sobre 293 C `#0046AD`) con el título de la pantalla |
| Resaltado | Contorno naranja 144 C `#E98300` en la sección que se narra y, un instante, en el control que se acciona |
| Zoom | Breve, a la sección narrada, hasta 1,5× y con la sección en no más del 80 % del cuadro para no perder el contexto; vuelve al plano completo antes de las acciones, para que se vea su efecto |
| Música | Loop suave generado en local (`musica.py`), a −15 dB bajo la voz, que baja cuando se habla y se funde al final |
