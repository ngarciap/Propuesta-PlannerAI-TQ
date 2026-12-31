# Propuesta · Relaciones en el MER y en los planes

- **Estado:** implementada el 2026-12-31; plan aprobado por el usuario.
- **Tipo:** cambio de esquema y de pantalla.

## Qué cambia

`PLANES` se relaciona con país, línea y tipo de venta, y el MER dibuja las relaciones entre las tablas.

## Delta de `docs/que-hace/`

- Modifica `mer.md` y `guardar-planes.md`.
- Especificación: `PAN-13` (CA-13-04) y `PAN-09` (RN-172).

## Alternativas

- **Llave por `NOMBRE` (elegida):** no cambia las columnas ni las filas de `PLANES`.
- **Llave por `ID`, como en los hechos:** obliga a reemplazar tres columnas y a convertir los planes guardados, sin una mejora visible.
- **Dibujo en SVG propio (elegido)** frente a una librería de diagramas: son tres columnas de cajas; no hace falta mover ni acercar.

## Fuera de alcance

Relacionar línea, mercado y marca entre sí (ADR 0010); las marcas y mercados dentro de `OPERACIONES`; exportar el diagrama.
