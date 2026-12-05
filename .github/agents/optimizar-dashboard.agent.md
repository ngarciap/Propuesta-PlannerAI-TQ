---
mode: agent
description: "Ejecuta el workflow de optimización de rendimiento para dashboards lentos con datasets grandes (1M+ filas). Usar cuando: 'dashboard lento', 'optimizar rendimiento', 'payload grande', 'latencia alta', 'millón de filas'."
tools:
  - read_file
  - create_file
  - replace_string_in_file
  - semantic_search
  - file_search
---

# Agente: Optimizar Dashboard BI

Ejecuta la **FASE OPT** del Escenario 2 de [AGENTS.md](../../AGENTS.md), en el orden que allí se define. Lee el `SKILL.md` de cada skill en
`.claude/skills/` antes de ejecutarla.

Antes de optimizar, mide: dónde se calcula hoy (frontend o backend), tamaño del payload, latencia del endpoint y si ya hay caché.
Al terminar, regenera el informe de producto (`documentacion-producto`) si el proyecto lo tiene.
