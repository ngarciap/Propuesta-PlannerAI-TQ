# Infraestructura: ambientes y conexiones con detalle

Los diagramas de infraestructura **no pueden quedarse en cajas y flechas genéricas**. Un directivo debe poder leer cada flecha y cada recuadro sin abrir nada más. Esta regla vale para cualquier sistema.

## Regla del detalle

1. **Toda flecha dice qué + cómo (+ cuándo si consta).** Prohibidas las etiquetas desnudas: «HTTP», «API key», «HTTPS JSON», «despliega», «llama a». Formato en el diagrama de ejecución: `Qué:` lo que viaja · `Cómo:` protocolo, formato, autenticación, verbo y ruta · `Cuándo:` disparador o frecuencia (automático, a demanda, con reintentos, asíncrono).
2. **Cada ambiente es un recuadro propio**, no una lista: rama (o disparador) → etapa → entorno → grupo de variables (solo el **nombre**) → componente que se despliega → tipo de alojamiento. Una flecha por pipeline y componente dice qué etapa lo publica y bajo qué condición (rama).
3. **Cada caja trae lo medible**: tecnología y versión, tamaño (pantallas, endpoints, tablas) y alojamiento declarado.
4. **Sentido y cantidad**: las integraciones distinguen lo que el sistema **envía** de lo que **recibe**, y las respuestas asíncronas (callbacks, webhooks) van punteadas.
5. **Solo lo que consta.** Lo que no esté en el repositorio, la especificación o lo que el agente redactó con fuente, no se dibuja (ni regiones, ni tipos de cómputo, ni mapeos rama → producción que no estén en los pipelines). Nunca URLs, IPs, claves ni valores de variables: solo nombres.

## De dónde sale cada dato

| Dato | Fuente (script) |
|---|---|
| Ramas, etapas, entorno por rama, grupos de variables, aplicación y artefacto que se compila, rutas que no disparan el pipeline, componente que despliega | Pipelines (`_infra.js → analizarYaml`): Azure Pipelines con plantillas por etapa (`stageRef`, `head`, `environment`, `group`) y GitHub Actions (`environment`, condición de rama). En otros formatos solo se obtienen las ramas |
| Alojamiento | `web.config` (IIS, iisnode), Dockerfile, compose, Kubernetes/Helm, IaC, `Procfile`… |
| Qué viaja, cómo, cuándo y qué pasa si falla en cada integración declarada | Las `INT` de la especificación: Qué hace, Tipo (automática o manual), Entra por, Quién prepara el insumo, Pasos a mano, Cuándo, Si falla (`_integraciones.js → desdeEspecificacion`) |
| Llamada saliente detectada en el código: verbo, librería, tiempo límite, reintentos | Los `.py` del módulo con `httpx`/`requests`/`aiohttp` (`_integraciones.js → desdeCodigo`) |

Resultado en `datos/infra.json` (`ambientesDetalle`, `pipelines[].detalle`) y `datos/integraciones.json` (flujos `sale`/`entra` con `que`, `como`, `cuando`); `resumen.json` trae la versión compacta.

## Lo que afina el agente

El script deja un detalle automático razonable; el agente lo completa con lo que solo el negocio sabe, en `contenido.json → arquitectura` ([contenido-json.md](contenido-json.md)):
- `integraciones`: por id de sistema externo (lo trae `resumen.json → integraciones`), `flujos: [{ sentido: "sale"|"entra", modulo?, que, como?, cuando? }]`. Lo que escribe reemplaza campo a campo al automático del mismo sentido (y módulo); lo que omite se conserva de la evidencia. `que` debe nombrar los datos de negocio (p. ej. «Pedidos confirmados, con sus líneas y totales»), no el nombre de un servicio. Fuentes: FUNC y RN que citan la integración, SUP del sistema externo. Un flujo que el script no vio (p. ej. un archivo por SFTP) se agrega con `sentido`, `que` y `como`.
- `promocion`: cómo avanzan los cambios entre ambientes (p. ej. «dev → test → main») **si consta** en la documentación del repositorio; el script no lo deduce.

Los mismos datos alimentan el panel «Sistemas externos» del diagrama general, el detalle al pasar el cursor por las flechas de sistema externo del diagrama de conexiones y la página de Integraciones (coherencia: no redactes algo distinto en cada sitio).

## Cómo se verifica

`verificar-navegador.mjs` (A14) falla si: alguna flecha de los diagramas de infraestructura tiene menos de 4 palabras o sin etiqueta; una dice «Qué» sin «Cómo»; hay menos flechas con «Qué» y «Cómo» que flujos en `integraciones.json`; faltan recuadros de ambiente respecto de `resumen.json → infraestructura.ambientesDetalle`; o los pipelines declaran el entorno y el diagrama no lo muestra. Mira además la captura `infraestructura-1440.png`: nada de texto cortado ni títulos montados sobre los nodos.
