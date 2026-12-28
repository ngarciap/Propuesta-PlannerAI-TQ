---
id: PAN-07
nombre: Configuración
tipo: configuracion
ruta: /configuracion
roles: [Administrador]
modelo: MOD-03
codigo: [VisualizacionTemplate.API/modules/configuracion, VisualizacionTemplate.WEB/src/modules/configuracion]
estado: mock
ado: pendiente
---

# PAN-07 · Configuración

**Objetivo:** definir hasta qué mes la aplicación toma el real y desde cuál el estimado, y más adelante mantener los métodos de distribución, las ventanas históricas, el rango de días de inventario y el calendario de apertura y cierre de periodos.
**Fuera de alcance:** cargar los reales; editar maestras de país, marca, mercado y tipo venta, que llegan del DWH (INT-01).
**Quién lo usa:** el Administrador funcional, al iniciar cada ciclo de planeación y cuando el corte automático no sirve.

- **RN-71** 🟩 El Administrador abre y cierra periodos por país (RN-29); cerrar un periodo expira las propuestas pendientes (RN-28).
- **RN-72** 🟩 El Administrador configura la ventana histórica de cobertura y estacionalidad (RN-16 y RN-74), el rango de días de inventario de la alerta (RN-17) y el margen de la viabilidad (RN-76).

## Corte de los reales

**Qué ve:** el último mes con real, en una lista con «Automático» y los meses del año en curso que ya tienen real; debajo, qué meses quedan como real, como estimado y como planeación, y quién hizo el último cambio.
**Qué puede hacer:**
1. Elige un mes o «Automático» y ve el efecto antes de guardar.
2. Presiona «Guardar».
**Escribe:** el corte, en la base de datos, con quién y cuándo.
**Si falla:**
- El nuevo corte vuelve imposible un total guardado en un plan → se lee qué plan y qué total; el corte no cambia.
- Otro Administrador cambió el corte antes → se lee que debe recargar; el corte no cambia.
**Captura:** `configuracion-corte`

- **RN-125** 🟩 El corte es uno para todos los países y usuarios, y rige Planeación Tabular, SO Móvil, la Gráfica y el asistente: hasta ese mes se usa el real; después, el estimado.
- **RN-126** 🟩 Son estimados los meses entre el último real y el inicio de la planeación: con real a octubre de 2026 y PPTO 2027, noviembre y diciembre de 2026. Toman la cifra que usa cada bloque (el escenario elegido o el forecast).
- **RN-127** 🟩 En «Automático» el corte es el último mes con real cargado: el real que llega reemplaza su estimado. Un mes fijado se mantiene hasta que el Administrador elija otro o vuelva a «Automático».
- **RN-128** 🟩 Solo se puede fijar un mes del año en curso con real cargado. El corte no borra reales: al avanzarlo vuelven a verse.
- **RN-129** 🟩 Una cifra digitada no impide cerrar su mes: manda el real (RN-131). El corte solo se rechaza si un total guardado (trimestre, año o participación) se vuelve imposible de cumplir con los reales — porque ese plan dejaría de calcularse.

**Insumo:** datos sintéticos con real hasta octubre de 2026.
- **CA-07-01** Abre la pantalla sin configurar → «Automático», real de enero a octubre, estimado de noviembre a diciembre de 2026 y planeación de 2027.
- **CA-07-02** Fija agosto y guarda → SO Móvil dice «Real hasta el mes 8 de 2026», septiembre y octubre pasan a estimado con color y la Gráfica cierra en ago-26; al volver a «Automático», todo queda como antes.
- **CA-07-03** En «Automático» llega el real de noviembre → noviembre muestra el real sin cambiar la configuración.
- **CA-07-04** Un plan guardado tiene una cifra en septiembre de 2026 y el corte está en agosto; elige «Automático» → el corte cambia y septiembre muestra el real. Si lo guardado es un total del trimestre 3 menor que sus reales, se lee el plan y el corte sigue en agosto.
- **CA-07-05** Un Planner → no ve «Configuración meses» en el menú y el servidor rechaza su consulta.
- **CA-07-06** Otro Administrador cambió el corte antes → se lee que debe recargar y no se guarda.

## Lo que no hace

- No asigna roles; se asignan en el Componente de Seguridad.
- No fija el corte por país, línea o mercado.
- Todavía no abre ni cierra periodos por país (RN-71) ni configura ventanas, inventario o viabilidad (RN-72).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.3 | 2026-12-04 | Respuestas del negocio: Margen de la viabilidad | Ronda de preguntas de la Viabilidad | — | Líder del proyecto |
| 0.4 | 2026-12-28 | «Administración» pasa a llamarse «Configuración»; corte de los reales: RN-125 a RN-129 y CA-07-01 a CA-07-06 | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-28 | RN-129 y CA-07-04: una cifra digitada ya no impide cerrar su mes | Los estimados se digitan en SO Móvil (PAN-09, RN-131) | — | Líder del proyecto |
| 0.6 | 2026-12-28 | CA-07-05: la opción pasa a «Configuración meses», dentro del grupo «Configuración» del menú, que el Planner ve solo con Catálogo Herramientas | Menú lateral por grupos | — | Líder del proyecto |
| 0.7 | 2026-12-28 | «Planeación Tabla» pasa a llamarse «Planeación Tabular» | Pedido del Planner | — | Líder del proyecto |
