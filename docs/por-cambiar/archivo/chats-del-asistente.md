# Propuesta · Chats guardados y nueva conversación en el asistente

- **Estado:** aprobada por el usuario e implementada el 2026-12-29.
- **Tipo:** funcionalidad (RN-148 a RN-151).

## Qué cambia

1. El menú lateral tiene el grupo «Chats» con hasta cinco conversaciones del Planner, que se abren, renombran y eliminan.
2. El panel del asistente tiene «Nueva conversación».
3. Los chats se guardan en la base de datos. Al crear el sexto se borra el que lleva más tiempo sin mensajes.

## Delta de `docs/que-hace/`

- Modifica `asistente.md` y `menu-lateral.md`.
- Especificación: PAN-02. Decisión y alternativas: ADR 0009.

## Pruebas

- API: tope, aislamiento por usuario y validación, contra SQL Server. Navegador: `useChats.test.tsx`. E2E: CA-02-22 a CA-02-24.

## Fuera de alcance

Buscar, fijar o compartir chats, una página propia, títulos con IA y abrir chats por voz.
