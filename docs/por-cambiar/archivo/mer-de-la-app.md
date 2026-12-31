# Propuesta · MER de la App

- **Estado:** implementada el 2026-12-31; plan aprobado por el usuario.
- **Tipo:** funcionalidad nueva, tomada de la utilidad del mismo nombre de PyG Histórico.

## Qué cambia

El Administrador ve en `/mer` las tablas de SQL Server y las columnas de la base plana, leídas del ambiente.

## Delta de `docs/que-hace/`

- Añade `mer.md`.
- Modifica `menu-lateral.md`.
- Especificación: añade `PAN-13` con RN-162 a RN-164.

## Alternativas

- **Tarjetas por tabla (elegida):** hoy no hay llaves foráneas que dibujar y no agrega dependencias.
- **Lienzo con flechas, zoom y exportación, como el original:** agrega tres dependencias para mostrar cajas sin conectar. Conviene cuando
  el modelo Fact + Dim de la fase DESA traiga relaciones.

## Fuera de alcance

Crear llaves foráneas, cambiar el esquema, editar desde la pantalla y modificar PyG Histórico.
