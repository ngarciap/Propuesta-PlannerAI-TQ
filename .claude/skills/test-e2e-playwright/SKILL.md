---
name: test-e2e-playwright
description: Escribe y ejecuta las pruebas de extremo a extremo con Playwright a partir de los PAN de especificaciones/ — un archivo por pantalla o proceso, un test por CA de comportamiento visible, con el CA en el título — y reporta los vacíos que encuentre entre la especificación y lo construido. Usar al completar una pantalla o un proceso, antes del PR.
---

# Pruebas E2E con Playwright

Las pruebas E2E verifican lo que el usuario ve y hace, de punta a punta, contra los `CA` de un `PAN` (skill `especificacion-funcional`).
Son caja negra: validan la pantalla y las respuestas del API, no la lógica interna del backend.

## De la especificación a la prueba

| Especificación | Prueba |
|---|---|
| `PAN-01` | `tests/e2e/pan-01.spec.ts`, con `test.describe('PAN-01 Tablero de ventas', …)` |
| Sección del `PAN` | Un `test.describe` anidado, que trabaja dentro del contenedor de su `**Captura:**` |
| `CA-01-04` de comportamiento visible | `test('CA-01-04 muestra el cumplimiento del mes @smoke', …)` |
| `**Insumo:**` de la sección | Los datos del `page.route` o de la semilla de la prueba |
| `RN` sin `CA` | No se inventa un caso: se reporta como vacío |

- El ID del `CA` va al inicio del título; así lo cruzan el informe del cambio y el validador. Un test puede citar varios `CA` si los
  verifica juntos.
- Los `CA` que se deciden en el backend sin efecto visible (una validación de API, una cifra) se prueban en pytest
  (`test-unit-backend-fastapi`), no aquí.
- Etiquetas en el título:
  - `@smoke` para el camino principal de cada sección;
  - `@critical` para lo que bloquea la liberación;
  - `@regression` para el resto.
- `test.skip` cuando la funcionalidad del `CA` aún no existe; `test.fixme` cuando existe y no cumple. Ambos se reportan como vacío.

## Vacíos

Al escribir las pruebas se reporta al usuario, con severidad:

| Severidad | Qué es |
|---|---|
| CRITICAL | Seguridad o pérdida de datos |
| HIGH | Funcionalidad clave rota |
| MEDIUM | Comportamiento distinto al `CA` |
| LOW | UX |

Son vacíos:
- un `CA` que no se cumple;
- una `RN` o un "Si falla" del `PAN` que la pantalla no implementa;
- un comportamiento que la pantalla tiene y la especificación no dice.

El arreglo es del código o de la especificación, según lo que decida el negocio. La prueba no se adapta a lo construido.

## Infraestructura de la plantilla

| Pieza | Dónde |
|-------|-------|
| `playwright.config.ts` | `testDir: ./tests/e2e`, solo Chromium, `baseURL` `http://localhost:4200` |
| Backend | `webServer` levanta `uvicorn main:app` en el 8001 (otro con `E2E_API_PORT`, que llega al proxy como `VITE_API_PORT`) con el Python de `<Proyecto>.API/.venv`, el entorno de `scripts/entorno_demo.py` (sección «Datos») y `BE_AUTH_DISABLED=true` |
| Frontend | `vite build --outDir dist-e2e` y `vite preview` en el 4200, con `VITE_AUTH_DISABLED=true` y `VITE_API_BASE_URL` vacío; el proxy de `/api` de `vite.config.ts` aplica también a `preview` |
| Rol | Sin variable, backend y frontend corren con todos los roles. Un `CA` que exige otro rol (lo que el Usuario no ve, un 403) va en `<pan>.rol-<clave>.spec.ts`, con la clave de `ROLES` en minúsculas (`pan-02.rol-user.spec.ts`): la corrida normal lo ignora y `E2E_ROL=<clave> npx playwright test` corre solo esos archivos, con ese rol simulado. `informe_pruebas.py --e2e` hace una pasada por cada clave que encuentre |
| Puertos | Nunca reutiliza un servidor que ya esté arriba (`reuseExistingServer: false`): con el API o el `npm run dev` del desarrollador en el 8001 o el 4200, la corrida falla; deténgalos o use `E2E_API_PORT` |
| Prueba de referencia | `tests/e2e/smoke-healthcheck.spec.ts` |

El frontend se sirve con `preview` y no con el servidor de desarrollo:
- `preview` entrega el bundle ya construido, con pocos archivos;
- el servidor de desarrollo transforma cientos de módulos en cada carga, lo que en equipos con un antivirus que escanea cada archivo es
  lento.

Las variables `VITE_*` se pasan como variables de proceso porque tienen prioridad sobre los marcadores `#{...}#` del `.env`.

```
tests/e2e/
├── smoke-healthcheck.spec.ts   ← humo de la plantilla
├── pan-01.spec.ts              ← un archivo por PAN
└── support/                    ← page objects y datos, solo cuando se repiten entre specs
```

### Datos

Los datos de las pruebas son sintéticos: los del `**Insumo:**` de la sección, nunca una base con datos reales. `playwright.config.ts`
llama una vez por corrida a `scripts/entorno_demo.py` (`AGENTS.md`, «Datos de demostración») y levanta el backend con el entorno que
devuelve:
- **FASE MOCK** (`MODELO = "parquet"`): `BACK_MOCK` con la base plana sintética en `temp/e2e/`.
- **Desde DESA** (`MODELO = "sql"`): `BACK_DB` contra la base de pruebas `<BE_DB_NAME>_pruebas`, sembrada la primera vez y reiniciada
  con `reiniciar()` en cada corrida. Lo que un test escribe sigue ahí para el siguiente de la misma corrida: los tests que escriben
  usan escenarios o archivos propios, o el archivo corre en serie (`test.describe.configure({ mode: 'serial' })`).

El backend de E2E nunca reutiliza uno que ya esté arriba, porque tendría los datos del desarrollador. Los archivos que un proceso carga van en `tests/e2e/datos/`. Para validar solo la UI ante una respuesta difícil de
provocar, se intercepta el endpoint con `page.route('**/api/[Modulo]/**', ...)` y un `ApiResponse` con el insumo del caso.

## Buenas prácticas

- Selectores por `data-testid`, empezando por el de la `Captura` de la sección; `getByRole` cuando la prueba verifica accesibilidad.
- `expect(...).toBeVisible()` y demás aserciones con espera automática; nunca `waitForTimeout`.
- Tests independientes: cada uno navega a su ruta inicial y no depende del orden ni de datos previos.
- Page Object en `support/` cuando la misma interacción aparece en más de un spec.
- Casos negativos: cada línea de "Si falla" y cada validación de una `RN` tiene su test si su `CA` es visible.

## Ejecución

```bash
cd <Proyecto>.WEB
npx playwright install chromium     # una vez por máquina
npx playwright test                 # prepara los datos sintéticos y levanta backend y frontend propios (8001 y 4200 libres)
E2E_API_PORT=8011 npx playwright test   # con otro API ocupando el 8001
npx playwright test --ui            # depurar paso a paso
npx playwright test --grep @smoke   # solo las de humo

# Informe del cambio, con E2E incluido (skill informe-pruebas), con el .venv del API activado
python ../scripts/informe_pruebas.py --e2e
```

Se ejecutan a mano, no en el pipeline.

## Checklist

- [ ] Cada `CA` de comportamiento visible del `PAN` tiene un test que lo cita en el título
- [ ] Cada sección se prueba dentro del contenedor de su `Captura`
- [ ] Insumos sintéticos, tomados de la especificación
- [ ] Tests independientes, sin `waitForTimeout`
- [ ] Vacíos reportados con severidad
