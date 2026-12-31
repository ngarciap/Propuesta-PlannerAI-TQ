---
id: PAN-01
nombre: Cuadrícula de planeación
tipo: proceso
ruta: /planeacion
roles: [Planner]
modelo: MOD-01
codigo: [VisualizacionTemplate.API/modules/planeacion, VisualizacionTemplate.API/modules/asistente, VisualizacionTemplate.WEB/src/modules/planeacion]
estado: mock
ado: pendiente
---

# PAN-01 · Cuadrícula de planeación

**Objetivo:** definir las cifras del plan de una marca–país (mercado, participación, evacuación, cobertura y colocación) a cualquier nivel de agregación y obtenerlas mensualizadas al instante.
**Fuera de alcance:** la conversación con el asistente (PAN-02, en el panel lateral) y los dashboards (PAN-03), que comparten la misma pantalla; planeación por SKU.
**Quién lo usa:** el Planner, a diario durante el ciclo de planeación.

- **RN-42** 🟩 El contexto de planeación (país, marca o mercado, tipo venta, versión o escenario) está siempre visible y se cambia desde la búsqueda universal.
- **RN-43** 🟩 El Planner fija una celda mensual o una cifra a total año, trimestre o resto de año, y elige el método de distribución (RN-08 a RN-10).
- **RN-44** 🟩 Cada celda muestra si está fijada o calculada; los meses cerrados se ven como reales bloqueados.
- **RN-45** 🟩 El Planner fija marcas foco y el total línea y elige el método para repartir el residual (RN-11); las contradicciones se muestran antes de aplicar (RN-12).
- **RN-46** 🟩 El Planner ajusta la cobertura por mes con justificación opcional y ve al lado el inventario proyectado y los días de inventario, con la alerta de RN-17.
- **RN-47** 🟩 El Planner cambia el modo de cálculo (qué variable se deriva) por celda, grupo de celdas o escenario (RN-02).
- **RN-48** 🟩 Las tareas frecuentes (fijar una cifra, ver plan vs. forecast) se hacen en uno o dos pasos.
- **RN-49** 🟩 En la fase MOCK la cuadrícula se construye con el componente `Table` de la plantilla con edición de celdas; una librería de cuadrícula solo entra con aprobación de TI si la medición no alcanza RN-36.

## Filtros

**Qué ve:** País, Línea, Mercado, Marca, Tipo venta y Año en una fila.
**Filtros:**
- País, Línea, Mercado, Marca y Tipo venta: los de PAN-09, con sus predeterminados y dependencias, y compartidos con ella y con la Gráfica (RN-121).
- Año: selección simple; predeterminado el último disponible. Solo existe aquí: las otras dos pantallas muestran los dos años.
- Mercado y Marca filtran las filas de la cuadrícula y las listas de los dashboards; «Total línea» y «Marcas foco» siguen siendo de toda la línea.
**Si falla:**
- Línea en «(Todas)» → se usa la línea del mercado elegido; sin mercado se lee «Elija una línea o un mercado para ver su plan».
**Captura:** `planeacion-contexto`

- **CA-01-04** Elige filtros en SO Móvil y abre la Tabla → tiene los mismos y solo muestra las filas de ese mercado y esa marca; «Total línea» sigue siendo el de toda la línea.
- **CA-01-05** Elige «(Todas)» en Línea → se lee que elija una línea o un mercado; al elegir un mercado aparece el plan de su línea.
- **CA-01-06** Marca A está en dos mercados de la línea; digita su participación en Antigripales y guarda → la Tabla la muestra una vez por mercado, la cifra queda solo en Antigripales y sigue ahí al volver a abrir.

## Guardar y deshacer

**Qué ve:** en la barra de la cuadrícula, «Guardar (N)» con los cambios pendientes del plan y «Deshacer»; las celdas mensuales digitadas y sin guardar, en amarillo claro (RN-92).
**Qué puede hacer:**
1. Digita una celda mensual: se recalcula y queda en amarillo.
2. Presiona «Deshacer» para descartar todo lo digitado sin guardar y volver a lo guardado, con los mismos filtros (RN-94).
3. Presiona «Guardar» para guardar los cambios pendientes del plan (RN-93).
4. Cambia de filtro o de pantalla con cambios sin guardar: confirma si los descarta; a la Gráfica y a SO Móvil pasa sin aviso y sin perderlos (RN-101).
**Escribe:** el plan en la base de datos con quién y cuándo (RN-93).
**Si falla:**
- Otro Planner guardó el mismo plan antes → se lee que el plan cambió y que debe recargar; no se guarda nada (RN-95).
**Captura:** `planeacion-cuadricula`

**Insumo:** Marca A de Analgésicos, Colombia, Comercial, año siguiente.
- **CA-01-01** Digita 12,5 % de participación en marzo → la celda queda en amarillo y se lee «Guardar (1)»; al guardar deja el amarillo y «Deshacer» se deshabilita.
- **CA-01-02** Digita marzo y abril y presiona «Deshacer» una vez → las dos celdas vuelven a lo guardado, «Guardar» y «Deshacer» se deshabilitan y los filtros siguen iguales.
- **CA-01-03** Digita marzo y cambia el año → se lee «Si no guarda, lo que hizo en esta pantalla se perderá»; con «Seguir editando» sigue en el mismo año con marzo en amarillo, y con «Continuar sin guardar» abre el otro año sin cambios pendientes.

## Lo que no hace

- No exporta a Oracle EPM; eso se hace al congelar la versión (PAN-05).

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-04 | Versión inicial desde el PRD v0.1 | Inventario aprobado | — | Líder del proyecto |
| 0.2 | 2026-12-05 | Sección Guardar y deshacer (RN-92 a RN-95) y CA-01-01 | Pedido del Planner | — | Líder del proyecto |
| 0.3 | 2026-12-05 | «Deshacer» vuelve a lo guardado de una vez (RN-94); aviso al cambiar de filtro o pantalla (RN-101); CA-01-02 y CA-01-03 | Pedido del Planner | — | Líder del proyecto |
| 0.4 | 2026-12-28 | Sección Filtros: los mismos de la Gráfica y SO Móvil (RN-121), con mercado y marca nuevos; CA-01-04 y CA-01-05 | Pedido del Planner | — | Líder del proyecto |
| 0.5 | 2026-12-31 | Una marca en varios mercados tiene un bloque por mercado (RN-165): CA-01-06 | Decisión del negocio (ADR 0010) | — | Líder del proyecto |
