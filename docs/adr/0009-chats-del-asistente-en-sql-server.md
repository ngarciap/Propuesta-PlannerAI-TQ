# ADR 0009 · Los chats del asistente se guardan en SQL Server, por usuario

- **Estado:** aceptada
- **Fecha:** 2026-12-29
- **Aprobó:** Líder del proyecto

## Contexto

La conversación vivía en memoria y se perdía al recargar. El Planner pidió conservar hasta cinco y dejarlas en la base de datos.

## Opciones consideradas

1. **Una fila por chat, con el contenido en JSON.** El chat siempre se lee y se escribe completo, como los planes (ADR 0002). Contra: cada
   mensaje reescribe el chat y no se consulta por mensaje.
2. **Una tabla de chats y otra de mensajes.** Permite buscar y auditar por mensaje. Contra: dos tablas y más escrituras para algo que nadie pidió.
3. **`localStorage` del navegador.** Sin tabla. Contra: no pasa a otro equipo y queda en el disco de uno compartido.

## Decisión

Opción 1, en la tabla `CONVERSACIONES`. El dueño es el `sub` del token, no el nombre de usuario, que puede cambiar. El navegador genera la clave
del chat y es única por usuario, así que conocer la de otro no da acceso a él. El título es el primer mensaje: el modelo no escribe texto
libre (ADR 0005).

## Consecuencias

- Con una base configurada, los mensajes y las cifras que contienen quedan guardados hasta que el chat se elimina o sale por el tope de cinco.
- Un chat guardado que no cumple el esquema vigente no se muestra y queda un aviso en el registro.
- Con la autenticación desactivada todos comparten los chats del usuario simulado.
