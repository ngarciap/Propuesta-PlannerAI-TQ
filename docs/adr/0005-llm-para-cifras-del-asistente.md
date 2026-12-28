# ADR 0005 · LLM de cuenta propia para extraer cifras de SO Móvil, solo con datos sintéticos

- **Estado:** reemplazado en parte por el [ADR 0007](0007-agentes-de-ia-en-capas.md): el alcance del modelo y el respaldo por reglas; el proveedor y los límites de datos siguen vigentes
- **Fecha:** 2026-12-17
- **Aprobó:** Líder del proyecto
- **Relación:** completa el [ADR 0003](0003-orquestador-y-voz-del-asistente.md) para un agente; no lo reemplaza.

## Contexto

El Planner quiere dar por chat cifras de la Nueva Proyección de SO Móvil («pon 1.200 en marzo para Dolor y fiebre»). El enrutador por
reglas no entiende lenguaje libre. RN-41 (modelo y política de datos corporativos) sigue abierta: la conexión al Foundry de Azure de TQ
no está aprobada.

## Opciones

1. **Una llamada con una herramienta tipada** (`fijar_cifras_mercado`): el modelo solo rellena mercado y cifras por mes.
2. **Agente con bucle de herramientas**: encadena pasos, pero amplía la superficie de prompt injection y el costo.
3. Seguir con regex: no cubre lenguaje libre.

Proveedor: la cuenta propia del desarrollador (aprobada para este uso) mientras no llegue el Foundry.

## Decisión

Opción 1 con el SDK oficial `anthropic`. El agente `cifras` es el respaldo del enrutador: solo actúa si ninguna regla coincide y hay llave.
El LLM no escribe: su salida se valida con el esquema `FijarCeldas`. Entra como propuesta simulada y, por ser cifras de un mercado, el panel la aplica al instante como pendiente (RN-103); lo que decide es «Guardar» (RN-32, RN-93). La cuenta propia se usa **solo con
datos sintéticos**: el endpoint existe únicamente con `BE_USE_MOCK=BACK_MOCK`. Con datos reales de TQ no se usa hasta que RN-41 apruebe
el servicio corporativo.

## Ajuste del 2026-12-17

Con el modelo real, mostrar texto libre del modelo falló: razonaba en voz alta en inglés, contestó una pregunta ajena al trabajo y, ante
varios mercados, adivinó uno. Por eso el modelo debe elegir siempre una de dos herramientas (`tool_choice` «any»): `fijar_cifras_mercado`
o `no_aplica` con un motivo cerrado. Solo informa lo que el mensaje nombra; el servidor completa el mercado filtrado, valida país, línea,
tipo de venta, año y mercado contra lo que se ve, y escribe todas las frases. El razonamiento del modelo está desactivado: consumía los
tokens y no respondía.

## Ajuste: totales y crecimiento

La misma herramienta acepta un alcance (mes, trimestre o año). Para trimestre y año el modelo solo informa el total o el crecimiento; el
servidor calcula los meses (proporcional a lo que se ve) y entrega siempre `FijarCeldas`, porque SO Móvil solo pinta y cuenta como
fijadas esas celdas. Se descartó emitir `FijarRestriccion` (el motor reparte por estacionalidad y la pantalla no la reconocería). El
crecimiento exige el escenario de la pantalla, por eso la solicitud lleva `escenario`.

## Ajuste: charla breve

Para que un saludo no reciba la lista de ayuda, `no_aplica` suma los motivos cerrados `saludo`, `como_estas`, `gracias` y `despedida`. El
modelo solo los elige; la frase la escribe el servidor (`llm.CHARLA`). Se descartó dejar texto libre al modelo: es el fallo que motivó el
ajuste anterior. Un pedido de trabajo fuera de tema sigue recibiendo la ayuda.

## Consecuencias

- El mensaje del Planner (máximo 500 caracteres) y los nombres de los mercados salen al proveedor; las cifras del plan no.
- Pasar al Foundry es cambiar `crear_cliente` y `BE_LLM_*`; el agente y las pruebas no cambian.
- Sin llave, o con el proveedor caído, el asistente sigue con sus reglas y avisa.
- `httpx2` y otras dependencias del SDK pasan a producción.
- RN-40: antes del PR a `pruebas` o `main`, auditoría `tq-ciber-audit-projectia` con prompt injection.
