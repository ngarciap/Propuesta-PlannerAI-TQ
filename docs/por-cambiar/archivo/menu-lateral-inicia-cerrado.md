# Propuesta · El menú lateral inicia cerrado

- **Estado:** implementada el 2026-12-29; plan aprobado por el usuario.
- **Tipo:** cambio de una funcionalidad existente.

## Qué cambia

En escritorio, el menú lateral aparece colapsado en íconos al entrar o recargar; antes aparecía abierto. Al abrirlo, los grupos siguen
desplegados. Cambiar el tamaño de la ventana ya no lo abre: conserva su estado y solo se cierra al pasar entre escritorio y móvil.

## Delta de `docs/que-hace/`

- Modifica `menu-lateral.md`.

## Alternativas

- **Iniciar cerrado siempre (elegida):** es lo pedido y no guarda estado.
- **Recordar el último estado:** la aplicación no siempre abriría con el menú cerrado.

## Fuera de alcance

Recordar el estado entre sesiones y el diseño del menú.
