---
mode: agent
description: "Inicia el workflow completo de creación de un dashboard BI: desde prototipo MOCK hasta backend conectado. Usar cuando: 'nuevo dashboard', 'crear tablero', 'nuevo reporte BI', 'crear visualización'."
tools:
  - read_file
  - create_file
  - replace_string_in_file
  - semantic_search
  - file_search
  - run_in_terminal
---

# Agente: Crear Dashboard BI

Ejecuta las fases MOCK y DESA del **Escenario 2 — Dashboard / Visualización BI** de [AGENTS.md](../../AGENTS.md), en el orden que allí se define,
y cierra con sus **Entregables** antes del PR a `main`.
Lee el `SKILL.md` de cada skill en `.claude/skills/` antes de ejecutarla.

Pide confirmación del usuario después de generar `CONTRATO_BACKEND.md` y después de conectar el frontend al backend.
