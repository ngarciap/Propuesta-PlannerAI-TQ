---
name: test-unit-frontend-react
description: Skill para escribir las pruebas unitarias del frontend React con Vitest y React Testing Library — páginas, componentes y hooks, enfocadas en el comportamiento que ve el usuario y en los data-testid. Usar al completar la implementación de una página, componente o hook React.
---

# Pruebas del frontend (Vitest + React Testing Library)

## Infraestructura de la plantilla

| Pieza | Dónde |
|-------|-------|
| Configuración | Bloque `test` de `vite.config.ts`: entorno `jsdom`, archivos `src/**/*.test.{ts,tsx}`, un solo worker sin aislar, `restoreMocks`, `unstubGlobals` y `unstubEnvs` |
| Matchers de DOM y limpieza | `src/test/setup.ts`: `@testing-library/jest-dom/vitest`; después de cada prueba, `cleanup`, temporizadores reales y `localStorage`, `sessionStorage`, `document.title` y `window.innerWidth` en su estado inicial |
| Interacciones | `@testing-library/user-event` |
| E2E | Aparte: Playwright en `tests/e2e/*.spec.ts` (skill `test-e2e-playwright`); Vitest no los recoge |

```bash
cd <Proyecto>.WEB
npm run test:watch                          # mientras se desarrolla: carga jsdom una vez y repite solo lo afectado
npx vitest related src/modules/x/Pagina.tsx  # solo las pruebas que dependen de esos archivos
npm test                                    # suite completa, una corrida
```

En equipos con antivirus que escanea cada archivo, cargar jsdom tarda decenas de segundos: el modo observación paga ese costo una sola
vez por sesión. La suite completa se corre antes de cerrar el cambio, con el informe (`informe-pruebas`).

## Estado compartido entre archivos

Vitest corre todos los archivos en un solo worker sin aislar (`isolate: false`): la primera carga de jsdom sirve para todos, pero los
módulos, sus instancias únicas y el `window` de jsdom son los mismos para todos los archivos. Una prueba que deja estado rompe a otra
que corre después, en otro archivo, y la falla no se reproduce al correr ese archivo solo. Reglas:

- Sustituir con `vi.spyOn`, `vi.stubGlobal` y `vi.stubEnv`, que la configuración restaura después de cada prueba. Nunca reasignar a mano
  un método de una instancia única, una propiedad de `window` o `import.meta.env`.
- Sin `vi.mock` de módulos: el reemplazo queda en el caché de módulos compartido.
- Sin variables mutables a nivel de módulo en el archivo de prueba: cada prueba arma lo que usa dentro del `it` o de un `beforeEach`.
- `vi.useFakeTimers()` se puede usar; `setup.ts` vuelve a los temporizadores reales después de cada prueba.
- Lo que una prueba cambie del DOM global fuera de lo que `setup.ts` ya restaura (cookies, `document.body` fuera de `render`, listeners
  en `window`) se deshace en un `afterEach` del mismo archivo.
- Si una falla solo aparece en la suite completa, buscar estado que dejó otro archivo antes de tocar la prueba que falla.

Pruebas de referencia ya escritas:

| Archivo | Muestra |
|---------|---------|
| `src/modules/healthcheck/pages/HealthCheckPage.test.tsx` | Página: servicio sustituido, clic, estados por `data-testid` |
| `src/shared/hooks/useEntity.test.ts` | Hook: `renderHook`, `act`, aviso con `toast` |
| `src/shared/services/api.helper.test.ts` | `fetch` sustituido con `vi.stubGlobal` y `Response.json` |

## Convenciones

- El archivo de prueba va junto al código: `HealthCheckPage.tsx` → `HealthCheckPage.test.tsx`.
- `describe`, `it`, `expect` y `vi` se importan de `vitest`; no hay globales.
- Los nombres de `describe`/`it` describen el comportamiento en español: `it('muestra operativo y falla según la respuesta de cada endpoint')`.
- Arrange / Act / Assert separados por líneas en blanco, sin comentarios que los titulen.
- Datos sintéticos: nunca datos reales de clientes ni de empleados.

## Qué sustituir

Los servicios son instancias únicas exportadas (`healthCheckService`, `[modulo]Service`): se sustituye el método con `vi.spyOn` sobre esa
instancia y `restoreMocks` lo restaura después de cada prueba. No se usa `vi.mock` de módulos completos.

| Se prueba | Se sustituye | Cómo |
|-----------|--------------|------|
| Página o componente | Método del servicio | `vi.spyOn(servicio, 'metodo').mockResolvedValue(...)` |
| Hook sobre un `BaseService` | Método del servicio | Servicio de prueba que extiende `BaseService` + `vi.spyOn` |
| Repositorio o `api.helper` | `fetch` | `vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(cuerpo, { status })))` |
| Aviso al usuario | `toast` | `vi.spyOn(toast, 'error')` |

El cuerpo simulado de `fetch` es un `ApiResponse` (`{success, data, message}`): `requestJson` devuelve `data` o lanza `message`, también
con status 4xx y 5xx.

## Qué consultar

1. `getByTestId` / `findByTestId`: el `data-testid` es obligatorio en la plantilla y es el selector estable. Formato en `implementacion-microservicio`.
2. `getByRole` cuando la prueba verifica accesibilidad (botón con nombre, encabezado).
3. `findBy...` para lo que aparece después de una promesa; `waitFor` solo cuando no hay elemento que esperar.

Un elemento interactivo o de estado (cargando, vacío, error) sin `data-testid` se reporta como issue **HIGH**.

## Estados que toda página con datos cubre

| Estado | Arrange | Assert |
|--------|---------|--------|
| Cargando | Promesa que no resuelve: `mockReturnValue(new Promise(() => {}))` | `[modulo]-loading` visible |
| Datos | `mockResolvedValue(datos)` | Filas o tarjetas por `data-testid` |
| Vacío | `mockResolvedValue([])` | `[modulo]-empty` visible |
| Error | `mockRejectedValue(new Error('mensaje'))` | `[modulo]-error` con el mensaje |

## Ejemplo: hook del tablero

El hook `use[Modulo]` de [opt-frontend-dashboard-ligero](../opt-frontend-dashboard-ligero/SKILL.md) se prueba sustituyendo `getTablero`:
qué consulta, que agrupa filtros seguidos, que mantiene los datos al actualizar y que descarta una respuesta superada. El debounce es de 150 ms,
así que las pruebas usan temporizadores reales y `waitFor`.

```typescript
// src/modules/[modulo]/hooks/use[Modulo].test.ts
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { [modulo]Service } from '../services/[Modulo]Service';
import type { TableroResponse } from '../types/[modulo].types';
import { FILTROS_VACIOS, use[Modulo] } from './use[Modulo]';

const METRICAS = { real: 100, presupuesto: 100, cumplPct: 100, crecimientoPct: 0 };
const tablero = (fechaCierre: number): TableroResponse => ({
    lineas: [{ id: 'OTC', nombre: 'OTC', mes: METRICAS, marcas: [] }],
    totales: { mes: METRICAS },
    fechaCierre,
    opcionesFiltro: { canales: ['COMERCIAL', 'DROGUERÍA'], lineas: ['OTC'], marcas: [] },
});

const montar = async () => {
    const hook = renderHook(() => use[Modulo]());
    await waitFor(() => expect(hook.result.current.data).not.toBeNull());
    return hook.result;
};

describe('use[Modulo]', () => {
    it('carga el tablero sin filtros al montar', async () => {
        const consultar = vi.spyOn([modulo]Service, 'getTablero').mockResolvedValue(tablero(202610));

        const resultado = await montar();

        expect(consultar).toHaveBeenCalledExactlyOnceWith(FILTROS_VACIOS);
        expect(resultado.current.loading).toBe(false);
    });

    it('agrupa los cambios de filtro seguidos en una sola consulta', async () => {
        const consultar = vi.spyOn([modulo]Service, 'getTablero').mockResolvedValue(tablero(202610));
        const resultado = await montar();

        act(() => resultado.current.setFiltros({ ...FILTROS_VACIOS, canal: ['COMERCIAL'] }));
        act(() => resultado.current.setFiltros({ ...FILTROS_VACIOS, canal: ['COMERCIAL'], linea: ['OTC'] }));

        await waitFor(() => expect(consultar).toHaveBeenCalledTimes(2));
        expect(consultar).toHaveBeenLastCalledWith({ canal: ['COMERCIAL'], linea: ['OTC'], marca: [] });
    });

    it('mantiene los datos visibles mientras actualiza', async () => {
        const consultar = vi.spyOn([modulo]Service, 'getTablero').mockResolvedValue(tablero(202610));
        const resultado = await montar();
        consultar.mockReturnValue(new Promise(() => {}));

        act(() => resultado.current.setFiltros({ ...FILTROS_VACIOS, canal: ['COMERCIAL'] }));

        await waitFor(() => expect(resultado.current.isRefetching).toBe(true));
        expect(resultado.current.loading).toBe(false);
        expect(resultado.current.data?.fechaCierre).toBe(202610);
    });

    it('descarta la respuesta de una consulta que ya fue reemplazada', async () => {
        let responderVieja: (t: TableroResponse) => void = () => {};
        const consultar = vi.spyOn([modulo]Service, 'getTablero').mockResolvedValue(tablero(202610));
        const resultado = await montar();
        consultar.mockReturnValueOnce(new Promise(r => { responderVieja = r; }));
        consultar.mockResolvedValueOnce(tablero(202609));

        act(() => resultado.current.setFiltros({ ...FILTROS_VACIOS, canal: ['COMERCIAL'] }));
        await waitFor(() => expect(consultar).toHaveBeenCalledTimes(2));
        act(() => resultado.current.setFiltros({ ...FILTROS_VACIOS, canal: ['DROGUERÍA'] }));
        await waitFor(() => expect(resultado.current.data?.fechaCierre).toBe(202609));
        await act(async () => responderVieja(tablero(202501)));

        expect(resultado.current.data?.fechaCierre).toBe(202609);
        expect(resultado.current.isRefetching).toBe(false);
    });

    it('expone el mensaje del backend cuando la consulta falla', async () => {
        vi.spyOn([modulo]Service, 'getTablero').mockRejectedValue(new Error('Error interno del servidor'));

        const { result } = renderHook(() => use[Modulo]());

        await waitFor(() => expect(result.current.error).toBe('Error interno del servidor'));
        expect(result.current.loading).toBe(false);
    });
});
```

La página que usa el hook se prueba como `HealthCheckPage.test.tsx`: servicio sustituido y estados por `data-testid`.

Con un debounce largo (más de unos cientos de ms), `vi.useFakeTimers({ shouldAdvanceTime: true })` y
`userEvent.setup({ advanceTimers: vi.advanceTimersByTime })` evitan esperas reales. Para afirmar lo que pasa durante la espera se avanza
en dos pasos: primero hasta antes del debounce (la consulta no salió), después el resto, y la respuesta se espera con `findBy…`:

```typescript
await user.click(screen.getByTestId('ventas-filtro-linea-opcion-1'));
await act(() => vi.advanceTimersByTimeAsync(DEBOUNCE_MS - 1));
expect(getTablero).toHaveBeenCalledTimes(1);
await act(() => vi.advanceTimersByTimeAsync(1));
expect(await screen.findByTestId('ventas-resumen')).toHaveAttribute('data-estado', 'listo');
expect(getTablero).toHaveBeenCalledTimes(2);
```

Los cálculos no se prueban en el frontend: desde FASE DESA los hace el backend (`test-unit-backend-fastapi`). En FASE MOCK, las
funciones puras de cálculo del servicio del módulo sí llevan prueba unitaria con las reglas de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).

## Trazabilidad con la especificación

Cada `CA` del `PAN` (skill `especificacion-funcional`) que se verifica en un componente o una página tiene una prueba que lo cita en el
título; el informe del cambio y el validador los cruzan por ahí:

```tsx
it('CA-01-02 reinicia la marca al cambiar la línea', async () => { ... });
```

En FASE MOCK, los `CV` de muestra se prueban sobre las funciones de cálculo del navegador con el mismo título (`it('CV-02-01 …')`); al
migrar a DESA, la misma cifra pasa a probarse en pytest.

Severidad de los hallazgos: CRITICAL bloquea la funcionalidad, HIGH es comportamiento incorrecto o falta de `data-testid`, MEDIUM es una
validación incompleta, LOW es una mejora de UX o testabilidad.
