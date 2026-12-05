---
id: PAN-02
nombre: Asistente y propuestas
tipo: proceso
ruta: /planeacion#asistente
roles: [Planner]
modelo: MOD-03
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.API/modules/asistente, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-02 · Asistente y propuestas

**Objetivo:** que el Planner pregunte, pida análisis y dé instrucciones de modelo por chat o voz, y apruebe, ajuste o rechace las propuestas de cifras que arma el asistente, sin ingresar dato a dato.
**Fuera de alcance:** que el asistente escriba en el plan sin aprobación (RN-32).
**Quién lo usa:** el Planner, junto a la cuadrícula de PAN-01 en la misma pantalla.

- **RN-50** 🟩 La conversación es en español, por chat y por voz, con la transcripción visible.
- **RN-51** 🟩 El asistente responde preguntas sobre las variables con conclusiones escritas y, si aplica, un dashboard (PAN-03).
- **RN-52** 🟩 El asistente sugiere participación, cobertura o método de distribución con su razonamiento y los datos que lo soportan.
- **RN-53** 🟩 Instrucciones de modelo («fija estas 3 marcas y reparte el resto por peso histórico») se traducen a operaciones del motor y llegan como propuesta.
- **RN-54** 🟩 Cada propuesta muestra el antes y el después por variable y nivel; el Planner la aprueba completa o en parte (por marca, mes o variable), la ajusta y vuelve a simular, o la rechaza con motivo opcional.
- **RN-55** 🟩 Varias propuestas pendientes sobre las mismas celdas se muestran como conflicto y el Planner elige cuál prevalece.
- **RN-56** 🟩 El asistente explica el forecast en lenguaje no técnico y señala qué supuesto tendría que cambiar para llegar a la cifra del Planner.
- **RN-57** 🟩 Al proponer una participación, el asistente muestra la viabilidad (IND-13) y alerta si luce poco alcanzable.
- **RN-58** 🟩 Una propuesta aplicada se puede revertir y restaura los valores anteriores.

## Lo que no hace

- No consulta fuentes externas (RN-20).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-04 | Respuestas del negocio: RN-20 aplicada | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
