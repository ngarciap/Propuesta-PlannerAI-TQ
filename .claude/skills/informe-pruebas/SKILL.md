---
name: informe-pruebas
description: Ejecuta las pruebas del proyecto (pytest y Vitest; opcionalmente integración contra SQL Server y E2E con Playwright) y genera el informe HTML del cambio en informes/<cambio>/informe.html, con veredicto, cobertura contra la meta del 80 %, pruebas fallidas, trazabilidad de cada CA y CV de la especificación y observaciones para el negocio. Usar al cerrar un cambio, antes de abrir el PR, o cuando se pida un informe o evidencia de pruebas.
---

# Informe de pruebas

Las pruebas se ejecutan a mano, no en el pipeline. Cada cambio deja en el repositorio la última versión de su informe para comunicarlo a
los equipos; las versiones anteriores quedan en el historial de git.

```
informes/
├── <cambio>/                 ← se versiona
│   ├── informe.html          ← lo genera el script; no se edita a mano
│   └── notas.md              ← observaciones de esta skill (opcional)
└── .resultados/              ← JUnit, cobertura y logs crudos; ignorado por git
```

`<cambio>` es la rama actual con `/` cambiado por `-` (`feat/migraciones-alembic` → `feat-migraciones-alembic`), o el valor de `--cambio`.

## 1. Trazabilidad

El informe cruza los `CA` y `CV` de `especificaciones/` (skill `especificacion-funcional`) de cada `PAN` y `MOD` que ya salió de
`borrador` con las pruebas ejecutadas. Una prueba cubre un caso cuando su nombre lo cita:

| Suite | Cómo se cita |
|-------|--------------|
| pytest | En el nombre de la función: `test_ca_02_03_rechaza_marca_inexistente`, `test_cv_02_01_cumplimiento_de_la_linea` |
| Vitest | En el título del `it` o del `describe`: `it('CA-01-02 reinicia la marca al cambiar la línea', …)` |
| Playwright | En el título del `test`: `test('CA-01-04 muestra el cumplimiento del mes @smoke', …)` |

Una prueba puede citar varios casos. El estado de cada caso:

| Estado | Condición |
|--------|-----------|
| Aprobada / Fallida / Omitida | Según las pruebas ejecutadas que lo citan |
| No ejecutada | Una prueba lo cita, pero su suite no corrió (por ejemplo, E2E sin `--e2e`) |
| Sin prueba | Ninguna prueba lo cita |

Sin `especificaciones/`, el informe omite la sección de trazabilidad.

## 2. Ejecutar

Desde la raíz, con el `.venv` del API activado (`requirements-dev.txt` instalado) y `npm install` hecho en el frontend:

```bash
python scripts/informe_pruebas.py            # unitarias de backend y frontend
python scripts/informe_pruebas.py --integracion --e2e
```

| Opción | Efecto |
|--------|--------|
| *(ninguna)* | `pytest` y `vitest run` en paralelo, ambos con cobertura |
| `--integracion` | La misma corrida de pytest incluye las de integración (un solo arranque del intérprete); el informe las separa por la propiedad `suite` del JUnit. Requiere `BE_USE_MOCK=BACK_DB` y una base de pruebas **desechable** (ver `test-unit-backend-fastapi`); su cobertura se suma a la del backend |
| `--e2e` | Agrega Playwright sobre `tests/e2e/`. Requiere el backend arriba; el frontend lo levanta `playwright.config.ts` |
| `--cambio NOMBRE` | Carpeta del informe distinta a la rama |
| `--sin-ejecutar` | Regenera el HTML con la última ejecución (tras escribir `notas.md`) |

Las suites opcionales que no se piden, o que no tienen con qué correr (sin base de datos, sin specs), aparecen como **No ejecutada** con
el motivo: nunca como aprobadas. El script termina con código 1 si el veredicto es *No aprobado*. Si una suite no produce resultados,
el detalle queda en `informes/.resultados/<suite>.log`.

## 3. Veredicto

| Veredicto | Condición |
|-----------|-----------|
| **No aprobado** | Alguna prueba ejecutada falla, o una suite termina sin resultados |
| **Aprobado con observaciones** | Todo pasa, pero la cobertura del backend o del frontend está bajo el 80 %, o hay casos sin prueba aprobada: sin prueba, no ejecutada u omitida |
| **Aprobado** | Todo pasa, la cobertura cumple y todos los casos tienen prueba aprobada |

La cobertura es de sentencias, sobre `<Proyecto>.API` (sin `tests/` ni migraciones, `.coveragerc`) y sobre `src/` del
frontend (sin pruebas, tipos ni `main.tsx`, bloque `coverage` de `vite.config.ts`).

## 4. Observaciones

Con el informe generado, escribir `informes/<cambio>/notas.md` para quien no lee código y regenerar con `--sin-ejecutar`:

- Qué cambió y qué cubren las pruebas, en términos de las pantallas e indicadores de la especificación.
- Cada falla o caso sin prueba: impacto para el usuario y si bloquea la liberación.
- Riesgos que las pruebas no cubren (por ejemplo, E2E no ejecutado).

Formato: párrafos, listas con `- `, títulos con `#`, `**negrita**` y `` `código` ``. Las notas interpretan lo que el informe muestra;
nunca agregan cifras que el informe no tenga.

## 5. Publicar

1. Revisar el HTML en el navegador: el veredicto y las fallas deben coincidir con lo esperado.
2. Confirmar que ningún mensaje de error expone secretos o datos de clientes o empleados. El script ya oculta `PWD=` y `Password=` y
   corre pytest con `--tb=short` (sin los argumentos de cada función); nombres de servidor internos o datos reales en una aserción se
   corrigen en la prueba antes de regenerar.
3. Hacer commit de `informes/<cambio>/` junto con el cambio y referenciar `informes/<cambio>/informe.html` en el PR.
