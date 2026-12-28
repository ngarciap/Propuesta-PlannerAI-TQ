# ADR 0003 · Orquestador de agentes con enrutador intercambiable y voz del navegador

- **Estado:** reemplazado en parte por el [ADR 0007](0007-agentes-de-ia-en-capas.md): el enrutador por reglas; la voz sigue vigente
- **Fecha:** 2026-12-05
- **Aprobó:** Líder del proyecto

## Contexto

El Planner pidió el asistente en un panel lateral disponible en toda la aplicación, con voz, y que ahí viva el orquestador de agentes que
cambia la planeación. RN-41 (qué modelo de lenguaje y de voz, bajo qué política de datos) sigue abierta, y el asistente del MOCK responde
con guiones fijos.

## Opciones

1. **Esperar a RN-41** para construir el orquestador. Nada que mostrar del flujo multiagente hasta entonces.
2. **Orquestador con enrutador intercambiable.** Patrón *routing* de Anthropic, «Building effective agents»
   (https://www.anthropic.com/engineering/building-effective-agents): un clasificador dirige cada mensaje a un agente especializado.
   Hoy el clasificador son reglas; mañana un LLM, sin tocar agentes ni interfaz.
3. **LLM ahora.** Requiere aprobar RN-41, llaves y la auditoría de prompt injection (RN-40).

Para la voz: Web Speech API del navegador, Azure Speech con llave de TQ, o dejarla pendiente.

## Decisión

Opción 2. Cada agente es una función que recibe el turno y devuelve la respuesta; `EnrutadorPorReglas` implementa la interfaz
`Enrutador` con las reglas de antes, y la respuesta dice qué agente contestó. Para la voz, la Web Speech API: lo dictado queda en la caja
de texto y se envía a mano, de modo que ninguna instrucción por voz se ejecuta sin confirmación (RN-34).

## Consecuencias

- Pasar a un LLM es implementar `Enrutador` (y, si se quiere, agentes que redacten con el modelo) y pasarlo a `responder`.
- Con la Web Speech API el audio sale a Google (Chrome) o Microsoft (Edge). Aceptable en el MOCK con datos sintéticos; con datos reales
  necesita el visto bueno de seguridad o cambiar a un servicio corporativo (RN-100).
- Solo Chrome y Edge permiten dictar.
