---
id: MOD-01
nombre: Ventas y presupuesto
estado: desa
ado: pendiente
---

# MOD-01 · Ventas y presupuesto

**Objetivo:** saber cuánto se vendió frente al presupuesto, por canal, línea y marca, y qué pedidos están vencidos.
**Fuera de alcance:** inventarios y precios.
**Cómo se hace hoy:** Planeación Comercial consolida cada mes el Excel «Cierre comercial», que es el reporte de referencia.
**Granularidad:** día × marca × canal para ventas; mes × marca × canal para presupuesto.
**Volumen:** unos 2 millones de filas de venta por año, con 5 años de historia.
**Origen:** INT-01 (ventas) e INT-02 (presupuesto).
**Frecuencia:** ventas a diario, 6:30 a. m.; la fecha del último cargue sale de `FECHA_CARGUE`. Presupuesto una vez al año y en cada revisión.
**Seguridad de fila:** ninguna; todos los roles ven todos los canales.
**Jerarquías:**
- Producto: línea → marca.
- Canal: canal → subcanal.
**Modelo físico:** ER en el `README.md` del módulo `ventas` del API.

## Indicadores

### IND-01 Venta neta
- **Definición:** lo facturado menos devoluciones y notas crédito.
- **Fórmula:** venta bruta − devoluciones − notas crédito.
- **Tipo:** simple · aditivo.
- **Comparación:** M-12.
- **Formato:** millones de pesos, sin decimales.
- **Objetivo:** el presupuesto del período · mejora al subir.
- **Cómo leerlo:** la cifra grande es el mes elegido; la flecha compara contra el mismo mes del año anterior.
- **CV-01-01** (muestra) Venta bruta 1.000, devoluciones 100 y notas crédito 50 → 850.
- **CV-01-02** (conciliación) Venta neta de marzo de 2026, total compañía, contra «Cierre comercial» → diferencia ≤ 0,01 %.

### IND-02 Cumplimiento
- **Definición:** qué parte del presupuesto se alcanzó.
- **Fórmula:** IND-01 ÷ presupuesto × 100; con presupuesto 0 → 0.
- **Tipo:** derivado · no aditivo: en cada nivel se recalcula desde la venta y el presupuesto del nivel.
- **Comparación:** ninguna.
- **Formato:** porcentaje con un decimal.
- **Objetivo:** 100 % · mejora al subir.
- **Umbrales:** menos de 90 % rojo · de 90 % a 99,9 % amarillo · 100 % o más verde.
- **Cómo leerlo:** verde es meta cumplida; el total de una línea no es el promedio de sus marcas.
- **CV-02-01** (muestra) Marca A con venta 850 y presupuesto 1.000, marca B con 300 y 200 → A 85,0 %, B 150,0 % y la línea 1.150 ÷ 1.200 = 95,8 %, no el promedio 117,5 %.
- **CV-02-02** (regresión) Las cifras de los 1.200 cortes de `captura_tablero.json.gz` sobre los datos sintéticos coinciden después de optimizar → 0 diferencias.

### IND-03 Pedidos vencidos
- **Definición:** pedidos que pasaron su fecha de despacho sin despacharse.
- **Regla externa:** la bandera `VENCIDO` que calcula el ERP (hoja «Reglas» del informe de pedidos); el tablero cuenta pedidos únicos con la bandera.
- **Tipo:** simple · aditivo.
- **Comparación:** semana anterior.
- **Formato:** entero.
- **Objetivo:** 0 · mejora al bajar.
- **Frecuencia:** semanal, cada lunes.
- **Responsable:** ejecuta el Coordinador de despachos; verifica el Jefe de logística.
- **Acción ante el desvío:** reprogramar el despacho o anular el pedido en el ERP.
- **Cómo leerlo:** cada pedido cuenta una vez aunque tenga varias líneas.
- **CV-03-01** (muestra) 5 pedidos, 2 con la bandera y uno de ellos repetido en dos líneas → 2.

## Lo que no hace

- No recalcula la bandera de vencido; si la cifra no coincide con el ERP, el cargue del día está desactualizado.
- No guarda ventas de más de 5 años.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 1.0 | 2026-11-25 | Versión inicial | — | — | Líder de Planeación Comercial |
