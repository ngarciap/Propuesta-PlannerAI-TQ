# Patrón de Diapositivas (`/patron-diapositivas`)

## Qué hace hoy

- Opción del grupo Configuración del menú; solo la ve y la abre el rol Administrador. Muestra «Próximamente»; no llama al API.

## Cómo funciona

- Página `src/pages/Proximamente.tsx`, la misma de los [informes](informes.md); ruta `patron-diapositivas` en `App.tsx` y opción en
  `menuItems.tsx`.
- Pruebas: `src/components/Layout/MainLayout.test.tsx` y `tests/e2e/inicio.spec.ts`.
