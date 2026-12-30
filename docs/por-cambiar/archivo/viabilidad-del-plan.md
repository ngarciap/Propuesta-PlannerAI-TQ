# Propuesta · Evaluar la viabilidad del plan completo

- **Estado:** implementada el 2026-12-30; plan aprobado por el usuario.
- **Tipo:** funcionalidad nueva y cambio de la herramienta `evaluar_viabilidad`.

## Qué cambia

`evaluar_viabilidad` solo comparaba una participación con su techo. Ahora evalúa ritmos, crecimiento, mensualización, escenarios anteriores y
techo, muestra las diferencias contra el forecast, da un veredicto y abre una pantalla nueva, `/viabilidad`. Es la única navegación por escrito.

**Rediseño, aprobado e implementado el 2026-12-30:** la pantalla se resume y deja el detalle en «Ver datos»; al abrir, un recorrido muestra en SOMóvil de dónde
salen los ritmos; y la tabla contra el forecast se cambia por la Gráfica de Mercados con las tendencias.

## Delta de `docs/que-hace/`

- Añade `viabilidad.md`.
- Modifica `asistente.md`, `herramientas.md` y `menu-lateral.md`.
- Especificación: `PAN-12` nuevo; `MOD-02` añade IND-20 e IND-21; `PAN-02` ajusta RN-57 y RN-139; `PAN-11`, RN-121.

## Alternativas

- **Veredicto por reglas en el servidor (elegida):** repetible y sin enviar cifras del plan al proveedor.
- **Conclusión redactada por el modelo:** más natural, pero cambia entre consultas y saca cifras del plan (ADR 0007).
- **Calcular en el navegador:** reusaría los ritmos de SOMóvil, pero el chat responde desde el servidor y necesita el mismo veredicto.

- **Recorrido con la tabla real de SOMóvil (elegida):** muestra las cifras del Planner y sigue al informe si cambia.
- **Video o dibujo fijo:** más simple, pero sin sus cifras y se desactualiza.

## Fuera de alcance

Guardar o exportar evaluaciones, márgenes configurables y versiones guardadas del plan (PAN-05).
