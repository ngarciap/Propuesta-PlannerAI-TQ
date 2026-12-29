# ADR 0008 · Navegación por voz desde el Orquestador

- **Estado:** aceptada
- **Fecha:** 2026-12-28
- **Aprobó:** Líder del proyecto
- **Relación:** complementa el [ADR 0007](0007-agentes-de-ia-en-capas.md); la voz sigue siendo la del [ADR 0003](0003-orquestador-y-voz-del-asistente.md).

## Contexto

El Planner quiere abrir pantallas y cambiar filtros hablando, sin abrir el panel lateral. El PRD §10.1 dejaba al Orquestador sin herramientas
propias.

## Opciones consideradas

1. **Una herramienta `navegar` del Orquestador.** No cambia el plan ni consulta datos de negocio, y no agrega otra llamada al modelo.
   Contra: el Orquestador deja de solo delegar.
2. **Un tercer agente, Navegador.** Mantiene puro al Orquestador. Contra: una llamada más al modelo por cada orden, que es la espera que se nota al hablar.
3. **Un agente que pulsa los controles de la pantalla.** Sirve para cualquier pantalla sin declararla. Contra: podría pulsar «Guardar»,
   depende del diseño y es difícil de probar.

## Decisión

Opción 1. El servidor entrega la herramienta solo si el mensaje viene de «Hablar» y devuelve un destino que el navegador aplica con la misma
selección de filtros que usan las pantallas.

- Las pantallas son una lista cerrada con sus roles; una prueba la compara con el menú.
- El modelo propone y el servidor valida: el filtro debe existir en los datos y el Planner debe haberlo dicho. Si el modelo repite uno que ya
  está puesto, se ignora; si propone otro que no se dijo, se pregunta.
- Navegar nunca guarda ni descarta: con cambios sin guardar aparece el aviso de siempre.

## Consecuencias

- «Solo por voz» es una regla de experiencia, no un control de seguridad: quien llame al API puede enviar la marca de voz. No abre acceso,
  porque la respuesta es una ruta, y cada pantalla y cada endpoint siguen exigiendo su rol.
- Al proveedor sale además el nombre de la pantalla actual. Los nombres de pantallas van en la definición de la herramienta.
- Una pantalla nueva en el menú obliga a agregarla en `modules/asistente/navegacion.py`; si falta, la prueba falla.
- Una orden que navega y además pide una cifra se hace en dos solicitudes: la primera navega y devuelve lo pendiente; la segunda lo hace cuando
  cargó el plan nuevo. Hacerlo todo en la primera se descartó: el servidor no tiene los cambios sin guardar del plan de llegada ni sabe si el
  Planner aceptará el cambio de filtro.
