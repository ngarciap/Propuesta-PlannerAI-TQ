---
id: PAN-01
nombre: Tablero de ventas
tipo: tablero
ruta: /ventas/tablero
roles: [Administrador, Usuario]
modelo: MOD-01
codigo: [Ejemplo.API/modules/ventas, Ejemplo.WEB/src/modules/ventas]
estado: desa
ado: pendiente
---

# PAN-01 · Tablero de ventas

**Objetivo:** ¿cómo va la venta del mes frente al presupuesto y qué marcas explican la diferencia?
**Fuera de alcance:** la proyección del cierre del mes.
**Quién lo usa:** las gerencias de línea a diario; Planeación Comercial al cierre de cada mes.

## Filtros

**Qué ve:** una barra con período, canal y línea → marca, y la fecha del último cargue.
**Filtros:**
- Período: selección simple; por defecto, el último mes cerrado. Afecta a todo el tablero.
- Canal: selección múltiple; por defecto, todos.
- Línea → marca: selección múltiple; elegir líneas limita las marcas ofrecidas.
**Captura:** `ventas-filtros`

- **RN-01** 🟩 Cambiar la línea reinicia la marca a «Todas».
- **RN-02** 🟩 Los cambios de filtro seguidos se agrupan en una sola consulta.

**Insumo:** datos sintéticos de demo; último mes cerrado octubre de 2026; líneas Analgésicos (marcas A y B) y Vitaminas (marca C).
- **CA-01-01** Abrir el tablero → período «Octubre 2026», canal «Todos» y una sola consulta.
- **CA-01-02** Elegir la línea Vitaminas con la marca A elegida → la marca vuelve a «Todas» y solo se ofrece la marca C.
- **CA-01-03** Cambiar canal y línea con 200 ms entre cambios → una sola consulta.

## Resumen del mes

**Qué ve:** dos tarjetas, venta neta y cumplimiento, con su color de umbral y la variación contra M-12.
**Indicadores:** IND-01 e IND-02, en tarjetas.
**Captura:** `ventas-resumen`

- **RN-03** 🟩 Sin presupuesto cargado para el mes, el cumplimiento dice «Sin presupuesto» y no 0 % — porque 0 % se lee como incumplimiento total.

**Insumo:** octubre de 2026 con venta 1.150 y presupuesto 1.200; octubre de 2025 con venta 1.000.
- **CA-01-04** Abrir el tablero → venta «1.150», cumplimiento «95,8 %» en amarillo y variación «+15,0 %».
- **CA-01-05** Elegir noviembre de 2026, sin presupuesto → la tarjeta de cumplimiento dice «Sin presupuesto».

## Ventas por marca

**Qué ve:** una tabla por línea y marca con venta neta, presupuesto, cumplimiento y pedidos vencidos.
**Qué puede hacer:** expandir una línea, ordenar por columna y exportar a Excel lo que está filtrado.
**Indicadores:** IND-01, IND-02 e IND-03, en una tabla jerárquica.
**Captura:** `ventas-tabla-marcas`

- **RN-04** 🟩 El total de cada línea suma la venta y el presupuesto de sus marcas y recalcula el cumplimiento (IND-02).
- **RN-05** 🟨 La exportación lleva las mismas columnas y el mismo orden que la tabla.

**Insumo:** marca A con venta 850 y presupuesto 1.000; marca B con 300 y 200; 2 pedidos vencidos en la marca A.
- **CA-01-06** Expandir Analgésicos → A 85,0 %, B 150,0 % y la línea 95,8 %.
- **CA-01-07** Ordenar por cumplimiento descendente → B, A.
- **CA-01-08** Exportar → `ventas-por-marca.xlsx` con 3 filas: la línea y sus 2 marcas.

## Lo que no hace

- No muestra ventas de más de 5 años.
- No permite editar cifras.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 1.0 | 2026-11-25 | Versión inicial | — | — | Líder de Planeación Comercial |
