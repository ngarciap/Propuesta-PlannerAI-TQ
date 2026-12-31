---
ado:
  modo: ninguno            # mcp | handoff | ninguno
  proyecto: Capacidad_Visualizacion   # o Capacidad_Concretar_Y_Administrar
  area_path: pendiente
  epic: pendiente
datos:
  extensiones: [.csv, .xls, .xlsx, .xlsm, .xlsb, .parquet, .json.gz]
---

# Propuesta-PlannerAI-TQ

Aplicación para planear el presupuesto de ventas por mercados con el modelo mercado → participación → evacuación → colocación, con asistente de IA. El PRD de origen es [PRD_Planeacion_Presupuesto_Ventas_v0_1.md](PRD_Planeacion_Presupuesto_Ventas_v0_1.md).

Qué ve y qué hace el usuario en cada pantalla o proceso, y qué se verifica. El formato, los IDs y los estados están en el skill
[especificacion-funcional](../.claude/skills/especificacion-funcional/SKILL.md); un producto completo de ejemplo, en
[su carpeta ejemplo](../.claude/skills/especificacion-funcional/ejemplo/especificaciones/).

| Archivo | Qué describe |
|---|---|
| [MOD-01-plan-ventas.md](MOD-01-plan-ventas.md) | Plan de ventas: modelo de cuatro variables, restricciones e inventario en cliente |
| [MOD-02-real-forecast-competencia.md](MOD-02-real-forecast-competencia.md) | Reales, forecast, competencia y brechas |
| [MOD-03-gobierno.md](MOD-03-gobierno.md) | Versiones, propuestas, auditoría y calendario |
| [PAN-01-cuadricula-planeacion.md](PAN-01-cuadricula-planeacion.md) | Cuadrícula de planeación |
| [PAN-02-asistente-propuestas.md](PAN-02-asistente-propuestas.md) | Asistente y propuestas |
| [PAN-03-dashboards-dinamicos.md](PAN-03-dashboards-dinamicos.md) | Dashboards dinámicos |
| [PAN-04-comparacion-versiones.md](PAN-04-comparacion-versiones.md) | Comparación de versiones |
| [PAN-05-versiones-escenarios.md](PAN-05-versiones-escenarios.md) | Versiones y escenarios |
| [PAN-06-eventos-comerciales.md](PAN-06-eventos-comerciales.md) | Eventos comerciales |
| [PAN-07-configuracion.md](PAN-07-configuracion.md) | Configuración: corte de los reales |
| [PAN-08-auditoria.md](PAN-08-auditoria.md) | Auditoría de cambios |
| [PAN-09-so-movil.md](PAN-09-so-movil.md) | SO Móvil: informe de mercado con Nueva Proyección y ritmos |
| [PAN-10-herramientas-asistente.md](PAN-10-herramientas-asistente.md) | Catálogo de herramientas del asistente con su estado |
| [PAN-11-grafica.md](PAN-11-grafica.md) | Gráfica de Mercados TQ con el escenario editable |
| [PAN-12-viabilidad.md](PAN-12-viabilidad.md) | Viabilidad del plan contra la historia, los escenarios y el forecast |
| [PAN-13-mer.md](PAN-13-mer.md) | MER de la App: tablas y columnas del modelo de datos |
| [reglas-generales.md](reglas-generales.md) | Reglas que aplican a todo el producto |
| [integraciones.md](integraciones.md) | DWH, forecast, Oracle EPM y servicio de lenguaje y voz |

## Glosario

- **Planner:** quien construye y ajusta el plan de su(s) país(es), línea(s) y marca(s).
- **Mercado:** tamaño del mercado al que pertenece la marca.
- **Participación:** porcentaje del mercado al que aspira la marca. No se promedia: se recalcula en cada nivel.
- **Evacuación:** sell-out; mercado × participación.
- **Colocación:** sell-in, la venta de TQ al cliente; evacuación × índice de cobertura.
- **Índice de cobertura:** relación entre colocación y evacuación.
- **Llenado de piscina:** evento en que se carga inventario al cliente antes de que lo evacúe.
- **Días de inventario:** cuántos días de evacuación cubre el inventario proyectado del cliente.
- **Resto de año:** los meses abiertos del año en curso.
- **Marca foco:** marca cuya cifra fija el Planner; las demás reciben el residual del total línea.
- **Propuesta:** cambio de cifras que arma el asistente; entra al plan como pendiente y llega a la base solo con «Guardar».
- **SO Móvil:** informe del mercado por años y meses con la Nueva Proyección; se escribe siempre «SO Móvil».
- **Ritmo trimestral:** cuánto pesa un trimestre frente al anterior.
- **Nueva Proyección:** cifras de mercado que el Planner digita para el año en curso y los siguientes.
- **Venta normalizada:** promedio de tres meses de la colocación, como participación del mercado.
- **SOM:** participación de mercado, el eje derecho de la gráfica.
- **Versión congelada:** la aprobada que se exporta a Oracle EPM y al DWH; ya no se edita.
- Se escriben siempre completos: «Oracle EPM», «Tecnoquímicas».
