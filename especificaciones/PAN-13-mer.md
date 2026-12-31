---
id: PAN-13
nombre: MER
tipo: tablero
ruta: /mer
roles: [Administrador]
modelo: MOD-03
codigo: [VisualizacionTemplate.API/modules/mer, VisualizacionTemplate.WEB/src/modules/mer]
estado: mock
ado: pendiente
---

# PAN-13 · MER

**Objetivo:** ¿qué tablas, columnas y relaciones tiene hoy el modelo de datos de la aplicación?
**Fuera de alcance:** ver los datos de una tabla; cambiar el esquema; mover las cajas del diagrama, acercarlo o exportarlo.
**Quién lo usa:** el Administrador, para revisar el modelo o confirmar que una migración quedó aplicada.

- **RN-162** 🟩 La estructura se lee de los datos reales del ambiente en cada consulta, no de un modelo escrito a mano — porque debe mostrar lo que de verdad está aplicado.
- **RN-163** 🟩 Una relación solo se muestra si hay una llave foránea declarada; no se deduce por el nombre de la columna.
- **RN-164** 🟩 Solo se publica la estructura y el número de filas: ni datos ni el nombre del servidor.

## Modelo de datos

**Qué ve:** primero, el diagrama: las tablas que se relacionan y una flecha de cada llave foránea a la columna que referencia, con el nombre de las tablas sin relaciones debajo. Luego, las tablas de SQL Server, cada una en una tarjeta con su número de columnas y filas; por columna, el nombre, el tipo, si es llave primaria, si es obligatoria y, si es llave foránea, a qué columna apunta.
**Qué puede hacer:** recargar para volver a leer la estructura.
**Captura:** `mer-modelo`

**Insumo:** la base de pruebas migrada.
- **CA-13-01** Abre «Configuración > MER» → ve `PLANES` con `ID` como llave primaria y `PAIS` como `nvarchar(80)`.
- **CA-13-02** Sin SQL Server configurado → se lee que no hay base de datos configurada.
- **CA-13-04** Abre la pantalla → el diagrama une `FACT_MARCA`, `FACT_MERCADO` y `PLANES` con sus dimensiones.
- **CA-13-03** Un Planner → no ve la opción en el menú y el servidor rechaza su consulta.

## Lo que no hace

- No muestra los datos de las tablas.
- No crea ni cambia tablas ni relaciones.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 0.1 | 2026-12-31 | Versión inicial | Pedido del usuario | — | Líder del proyecto |
| 0.2 | 2026-12-31 | Sale la base plana: los datos de mercados están en SQL Server | ADR 0010 | — | Líder del proyecto |
| 0.3 | 2026-12-31 | Diagrama de relaciones: CA-13-04. En el menú se llama «MER» | Pedido del usuario | — | Líder del proyecto |
| 0.4 | 2026-12-31 | La pantalla se llama «MER» en todas partes | Pedido del usuario | — | Líder del proyecto |
