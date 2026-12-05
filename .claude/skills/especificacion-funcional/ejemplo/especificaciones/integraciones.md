# Integraciones

### INT-01 Ventas diarias desde el DWH
- **Tipo:** automática.
- **Qué hace:** el DAG `Ventas_Diarias` del EDS carga las ventas del día anterior en `FactVentas` y registra `FECHA_CARGUE`.
- **Cuándo:** a diario, 6:30 a. m.
- **Si falla:** el tablero sigue con los datos del día anterior y muestra la fecha del último cargue.

### INT-02 Presupuesto desde Planeación Comercial
- **Tipo:** manual.
- **Quién prepara el insumo:** Planeación Comercial exporta el presupuesto de su modelo en Excel y lo pasa a la plantilla de cargue.
- **Pasos a mano:** copiar la hoja «Presupuesto» como valores y quitar las filas de subtotal.
- **Entra por:** PAN-02.
- **Cuándo:** una vez al año y en cada revisión.
- **Si falla:** el cumplimiento del mes nuevo dice «Sin presupuesto» hasta que se cargue.

## Historial

| Versión | Fecha | Cambio | Justificación | PR o ADO | Aprobó |
|---|---|---|---|---|---|
| 1.0 | 2026-11-25 | Versión inicial | — | — | Arquitecto del proyecto |
