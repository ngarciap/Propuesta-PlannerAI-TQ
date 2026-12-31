# Asistente (panel lateral, en todas las pantallas)

Especificación: PAN-02 en `especificaciones/`. Decisiones de arquitectura: [ADR 0007](../adr/0007-agentes-de-ia-en-capas.md) (agentes),
[ADR 0003](../adr/0003-orquestador-y-voz-del-asistente.md) (voz), [ADR 0008](../adr/0008-navegacion-por-voz-desde-el-orquestador.md) (navegación) y [ADR 0005](../adr/0005-llm-para-cifras-del-asistente.md) (proveedor).

## Qué hace hoy

- El botón del asistente (un recuadro con «AI» y un destello), junto a la campana, solo lo tiene el rol Planner. Al pasar el cursor, enfocarlo
  con el teclado o tocarlo ofrece dos opciones (RN-143):
  - **Hablar:** empieza una conversación por voz sin abrir el panel. Es la única forma de moverse por la aplicación con el asistente.
  - **Escribir:** abre y cierra el panel a la derecha, que empuja el contenido (en móvil ocupa la pantalla). La aplicación recuerda en el
    navegador si quedó abierto (`localStorage`, clave `asistente-abierto`).
- Arriba del chat se lee el plan sobre el que trabaja: el contexto de Planeación, el del mercado filtrado en SO Móvil (año siguiente) o,
  en otras pantallas, el último usado. Sin ninguno, explica que abra Planeación desde SOMóvil o Planeación Tabular y no deja escribir.
- Un Orquestador de IA entiende cada mensaje y lo delega (RN-97). Cada respuesta dice qué agente actuó y con qué herramienta, por ejemplo
  «Planificador → Fijar celdas».
  - **Analista:** mercado, competidores, explicación del forecast, [viabilidad del plan](viabilidad.md) y cobertura histórica sugerida. No tiene
    herramientas que cambien el plan.
  - **Planificador:** fijar cifras, copiar el forecast, fijar una meta de período, marcas foco, repartir un total, llegar de a poco a un cierre, modo de cálculo y eventos.
  - Un mensaje puede pedir un cambio y un análisis: responden los dos agentes.
- Todo cambio válido entra al plan al instante como pendiente, en amarillo, hasta «Guardar» ([Guardar y deshacer](guardar-planes.md)), con
  una línea que dice qué quedó y «Revertir» (RN-103). Si la simulación no es válida no se aplica y se lee el motivo. Si el mensaje pide varios
  cambios y uno no se puede hacer, no se aplica ninguno.
- Si el plan cambió mientras el asistente respondía, o ya no es el que se ve, lo pedido queda como propuesta con su impacto y espera
  «Aprobar» o «Rechazar» (RN-54). Solo se aprueba o revierte lo que es del plan que se ve.
- **Fijar cifras** (RN-102, RN-104, RN-135): mercado, participación, evacuación o cobertura, en meses sueltos, la misma cifra en cada mes
  abierto, o el total de un trimestre o del año.
  - El total de mercado o evacuación se reparte entre los meses abiertos en proporción a lo que se ve. En participación y cobertura el
    valor del período se pone en cada mes abierto.
  - El crecimiento, solo de mercado y evacuación, se mide contra el mismo período de la Nueva Proyección del año en curso, con el
    escenario y los estimados de la pantalla. En Planeación no se puede pedir.
  - Las cifras van en la unidad de la pantalla: millones de pesos en Colombia y miles de dólares en los demás países; «40 mil millones»
    entra como 40.000. Una cifra sin variable es del mercado. Un mercado o una evacuación sin mes ni período es el total del año.
  - Varios períodos en un mensaje se aplican juntos; si repiten meses, no se aplica ninguno.
- **Copiar el forecast** (RN-133): fija los meses abiertos con el forecast vigente en el mercado filtrado y sus marcas TQ, en toda la línea, o
  solo en la marca y los meses que se nombren. Sin variable, la pregunta. «Todas» fija mercado, evacuación y cobertura, y la participación
  se calcula de ellas.
- **Repartir un total** (RN-168 a RN-171): el mercado de la línea, o la evacuación de la línea, de un mercado o de una marca en todos sus mercados, para un mes,
  un trimestre, el resto del año o el año. Admite un crecimiento frente al año anterior, solo desde SO Móvil y la Gráfica.
  - Todo lo que se mueve cambia en el mismo porcentaje, también lo digitado. Los meses cerrados y lo congelado se descuentan del total.
  - «Sin tocar Marca A» la congela en todos sus mercados; también se congela un mercado completo.
  - Si solo cambia el mercado, la evacuación queda fija en su cifra y el SOM se recalcula. Mercado y evacuación se pueden pedir juntos.
  - Si no se dice el nivel, lo pregunta. Con un mercado filtrado, el total de la línea cambia también los demás y la respuesta los nombra.
  - No se combina en un mensaje con una cifra de algo que compone el total: pide hacerlo en dos órdenes.
  - Si el plan ya tiene una meta o marcas foco sobre las mismas cifras y el reparto las contradice, no se aplica y se lee el motivo.
- **Llegar de a poco al cierre del año** (RN-173 a RN-175): «SOM de Marca A cerrando el año en 20 % y sube proporcionalmente».
  - La cifra es la de diciembre, no la del total del año. En el SOM, la respuesta dice cómo queda ese total con el mercado actual del plan.
  - SOM y cobertura parten del último mes real y cambian lo mismo cada mes abierto. Si el plan es del año siguiente, el primer paso es enero y
    los meses estimados del año en curso no cambian.
  - Mercado y evacuación parten de la cifra actual de cada mes y reciben una parte creciente del ajuste, para conservar la estacionalidad.
  - Reemplaza lo digitado en esos meses. Trabaja una marca en un mercado, o un mercado. También sirve para bajar.
  - Otra cifra de la misma variable en el mismo mensaje se pide aparte. Si una meta anterior lo contradice, no se aplica y se lee el motivo.
- **Fijar una participación** muestra además su viabilidad, que alerta pero no impide aplicarla (RN-57), y un botón para ver la evaluación completa.
- **«Evalúa la viabilidad»** responde el veredicto y abre la pantalla [Viabilidad](viabilidad.md), también por escrito (RN-157).
- Trabaja solo sobre lo que se ve. Si el mensaje nombra otro país, línea, tipo de venta o año, lo dice y no cambia nada. Si falta el mercado
  o la marca y hay varios, los pregunta con sus opciones, aunque el modelo haya supuesto uno. También pregunta el mercado de una marca que
  está en varios, al planear y al navegar (RN-167).
- «Forecast», «pronóstico» y «sugerido de TI» son lo mismo al mostrarlo, quitarlo, copiarlo o explicarlo (RN-145).
- Entiende mensajes que continúan la conversación («también el SOM», «y en abril 600», «aplícala») (RN-137).
- Si un agente pregunta un dato, lo que responda el Planner («mercado», «todas») le vuelve a ese agente; si pide otra cosa, se atiende lo nuevo (RN-147).
- Un saludo, un «gracias» o algo ajeno a la planeación reciben una frase fija (RN-106). El modelo nunca escribe texto para el Planner.
- Sin llave o con el proveedor caído, dice que no está disponible y no cambia nada (RN-136).
- La conversación, las propuestas y los gráficos fijados se conservan al cambiar de pantalla. Los gráficos fijados se pierden al recargar.
- **Chats (RN-148 a RN-151):** cada conversación se guarda en la base y aparece en «Chats», en el [menú lateral](menu-lateral.md), solo para su dueño.
  - «Nueva conversación», junto a cerrar el panel, empieza un chat vacío. Se guarda con el primer mensaje, que recortado es su título.
  - Hay hasta cinco. Al crear el sexto se borra, sin aviso, el que lleva más tiempo sin mensajes.
  - Al recargar vuelve el chat que estaba abierto en esa pestaña. La respuesta llega al chat donde se preguntó, aunque se abra otro.
  - Un chat reabierto trabaja sobre el plan que se ve. Tras recargar, lo aplicado antes ya no ofrece «Revertir» y lo pendiente se simula de nuevo.
  - Durante una conversación por voz no se cambia de chat ni se crea otro.
- Voz: el micrófono dicta en español (es-CO) en la caja de texto y el Planner revisa y envía; con «leer en voz alta» activo, las
  respuestas se leen. Usa la Web Speech API del navegador: solo Chrome y Edge, y el audio lo procesa el proveedor del navegador. En otros
  navegadores el micrófono queda deshabilitado.
- **Conversación por voz (RN-105):** con «Hablar» escucha y, al callar, envía lo dicho por el mismo camino del chat escrito. Lee la
  respuesta en voz alta (voz es-CO o la primera en español del equipo) y vuelve a escuchar. Una barra pequeña muestra el estado, lo que oyó y
  la respuesta, con «Interrumpir», «Terminar» y «Ver en el chat»; con el panel abierto solo muestra el estado y los botones. Sigue al cambiar de pantalla y queda en el chat. Termina con «Terminar»,
  tras dos escuchas seguidas sin voz, sin permiso de micrófono o si el mensaje falla. No pide revisar antes de enviar. Mientras tanto, el
  micrófono de dictado queda deshabilitado.
- **Navegar por voz (RN-139 a RN-142):** «llévame a la gráfica de Ecuador», «filtra la marca F», «quita el mercado», «abre la tabla de 2026».
  - Abre cualquier pantalla del menú que el rol pueda ver, también desde Inicio y sin un plan abierto.
  - Solo cambia los filtros que se nombran; una marca trae su mercado y su línea. Si algo no existe o no quedó claro, pregunta y no se mueve.
  - También cambia lo que se ve (RN-144): «muestra el forecast» y «quita el forecast» en la Gráfica, «muestra el inventario de Marca B» en los
    dashboards de la Tabla y «vuelve a la cuadrícula». Si el control es de otra pantalla, la abre. Una marca o un mercado que ya se ve se elige
    en la lista del dashboard; si no se ve, cambia los filtros.
  - Con cambios sin guardar que se perderían, aparece el aviso de siempre y el Planner decide en la pantalla.
  - **Órdenes mixtas (RN-146):** «ve a Ecuador y pon marzo en 500» navega, espera a que cargue ese plan y ahí pone la cifra o responde la
    pregunta, con una sola respuesta leída. Si el Planner cancela el cambio de filtro, no hace el resto. Si no hay plan abierto o no carga en
    15 segundos, lo dice. «Pon marzo en 500 y luego ve a Ecuador» no hace nada: pide dos órdenes.
  - Si el Planner acepta descartar cambios para seguir, el resto se hace, pero esa respuesta se ve en la barra y en el chat, no se lee.
  - Por escrito no navega: responde que se hace con «Hablar». La única excepción es evaluar la viabilidad.

## Cómo funciona

- `POST /api/Asistente/mensaje` recibe el contexto (por voz puede faltar), las operaciones del plan, el mensaje, el historial, el mercado
  y la marca filtrados y, desde SO Móvil y la Gráfica, el escenario y los planes del año en curso. Devuelve el texto, las acciones (agente, herramienta y parámetros), la propuesta
  simulada, la viabilidad y los gráficos. No guarda nada: el historial lo lleva el navegador.
- `GET /api/Asistente/conversaciones` devuelve los chats de quien llama; `PUT` y `DELETE /api/Asistente/conversaciones/{clave}` guardan y eliminan uno.
  Todas las consultas filtran por el `sub` del token ([ADR 0009](../adr/0009-chats-del-asistente-en-sql-server.md)). Guardar borra los que pasen de cinco en la misma
  transacción. Admite hasta 200 mensajes y 2 millones de caracteres; el navegador envía los últimos 200. Sin base configurada responden 503.
  Guardar y eliminar pasan de a uno, entre todos los usuarios, y esperan su turno hasta 10 segundos (`sp_getapplock`).
- Tabla `CONVERSACIONES`: una fila por chat y usuario, con título, contenido en JSON, fecha del último mensaje y auditoría. Revisión
  `20261229_d50ca1e9231b_crear_conversaciones`.
- `modules/asistente/service.py` llama al Orquestador, luego a los agentes delegados, y arma la respuesta. El agente recibe el mensaje
  literal, o la parte que le toca si el mensaje es mixto. Si el mensaje continúa la conversación, recibe además el último turno con acciones.
- `modules/asistente/herramientas.py` tiene las herramientas de cada agente con su contrato. Valida filtros, mercado y marca, y calcula con el
  motor de `modules/planeacion`. Agregar una herramienta es agregarla ahí a su agente.
- Un reparto o un ajuste gradual se guarda como cifras por mes (`fijar_celdas`), una operación por mercado o marca que cambia o se mantiene. Un plan admite 2.000 operaciones
  (`MAX_OPERACIONES`, en `modules/planeacion/schemas.py`); si un cambio pedido al asistente lo pasa, no se aplica y lo dice.
- `modules/asistente/navegacion.py` tiene la lista de pantallas con sus roles y valida los filtros contra los datos. El Orquestador recibe
  `navegar` solo si la solicitud trae `voz` (pantalla y filtros que se ven); la respuesta trae `navegacion` y el navegador la aplica.
- En una orden mixta la respuesta trae además `pendiente`: qué agente falta y su trozo literal del mensaje. Cuando la pantalla publica que cargó
  el plan de esos filtros, el navegador repite la solicitud con ese plan y lo pendiente en `encargos`, que va directo a los agentes sin pasar por el Orquestador.
- `modules/asistente/llm.py` llama al proveedor y obliga al modelo a responder con una herramienta. Una llamada que no cumple el contrato se
  devuelve al agente con su error, una sola vez.
- Al proveedor salen el mensaje, por voz el nombre de la pantalla, los filtros, los mercados y marcas TQ que se ven, los meses abiertos y los últimos seis mensajes con la
  herramienta y los parámetros usados. Se configura con `BE_LLM_API_KEY`, `BE_LLM_MODELO`, `BE_LLM_BASE_URL` (https salvo en la máquina
  local) y `BE_LLM_TIMEOUT` (`.env.example`). Hoy usa una cuenta propia, solo con datos sintéticos.
- En el navegador, `AsistenteProvider` (dentro de `PlanesProvider`) guarda el contexto activo, los chats con sus propuestas y los gráficos
  fijados. `pages/useChats.ts` los carga al abrir la aplicación y guarda cada cambio, en orden; `components/Layout/ListaChats.tsx` es la lista del menú. Las pantallas publican su contexto con `usePublicarContexto`; Planeación y SO Móvil se recalculan cuando cambia el plan.
- El endpoint exige el rol Planner.
- `pages/useConversacion.tsx`, montado en `App.tsx` por encima de las pantallas, lleva la conversación por voz y aplica la navegación;
  `components/Layout/BotonAsistente.tsx` y `BarraVoz.tsx` son el botón y la barra.
- Pruebas: `tests/modules/asistente/` con un proveedor falso por agente, `PanelAsistente.test.tsx`, `useConversacion.test.tsx`, `useChats.test.tsx`, `test_conversaciones.py`, `tests/e2e/chats.spec.ts`, `so-movil.spec.ts` y `navegacion-voz.spec.ts` con
  `tests/e2e/llm-falso.mjs`.

## Dudas

- El mismo chat abierto en dos pestañas no se combina: queda lo último que se guardó.
- No está definido cuánto tiempo se conservan los chats de quien deja de usar la aplicación: hoy no vencen.
- RN-41 sigue abierta: qué modelo de lenguaje y qué servicio de voz corporativo se usarán (la cuenta propia es temporal).
- El modelo real no es determinista y ninguna prueba automática lo cubre. En la revisión manual, «ahora solo marzo del mercado», después de
  copiar el forecast, volvió a preguntar la variable.
- En SO Móvil con «(Todos)» el panel conserva el último plan que se vio (RN-99) y el asistente pregunta el mercado.
- En la conversación por voz un error de transcripción se aplica sin revisión previa: queda pendiente hasta «Guardar» y se puede revertir.
- Las cifras de un reparto, de un ajuste gradual o de una copia del forecast quedan como números por mes: si después cambia el forecast o llega un nuevo mes real, esos meses no se mueven.
