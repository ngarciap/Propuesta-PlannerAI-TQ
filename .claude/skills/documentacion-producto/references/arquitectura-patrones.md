# Patrones de arquitectura y de diseño

La página de arquitectura dice, además de cómo se ve el sistema, **qué patrones lo construyen**. Los detecta `scripts/_patrones.js` en el código de cualquier proyecto con un catálogo genérico (`assets/patrones.json`) y los deja en `datos/patrones.json`; `armar_reporte.js` los pone justo después del diagrama general (`#arq-patrones`). El agente no los busca ni los dibuja: lee `resumen.json → patrones` y, si quiere, añade una nota por patrón.

## Qué se reporta (y qué no)

Un patrón entra **solo con evidencia**: una dependencia declarada en el manifiesto, una interfaz, un decorador o una construcción en el código, o una convención de nombres en suficientes archivos. Nunca por inferencia desde los specs ni de memoria. Sin evidencia no hay ficha (el verificador falla si el HTML trae un patrón que no está en `patrones.json`).

| Confianza | Cuándo |
|---|---|
| **Confirmado** | Lo prueba una dependencia, una construcción del código (decorador, interfaz, clase base) o lo siguen ≥ 5 archivos |
| **Probable** | Solo coincide la convención de nombres en menos de 5 archivos |
| **Declarado** | Lo añadió el agente en `ajustes.json` con evidencia propia |

Se revisan los archivos de código de las raíces de backend y frontend (sin pruebas, mocks de prueba ni migraciones; máx. 400 KB por archivo; comentarios descartados). Cada ficha trae: nombre, capa (Frontend, API, Datos, Transversal), **qué es**, **qué aporta**, y **dónde se ve** (cantidad de archivos, ejemplos de carpetas distintas, nombres de clases o dependencia declarada).

## Catálogo

`assets/patrones.json` agrupa dos tipos. Para añadir un patrón basta una entrada nueva (campos explicados en su `_ayuda`).
- **Arquitectura**: cliente-servidor/SPA + API, API REST, monolito modular, servicios independientes, capas, hexagonal, CQRS, mensajería, GraphQL, tiempo real, serverless, modo sin conexión, autenticación con tokens, tareas en segundo plano, integración con sistemas externos, base de datos compartida, migraciones, migraciones aplicadas al arrancar (Alembic), configuración por entorno (`BaseSettings`), monorepo.
- **Diseño**: inyección de dependencias (`Depends`), repositorio, ORM (SQLAlchemy), esquemas Pydantic, capa de servicios del frontend, clases base, singleton, fábrica, estrategia, observador, decorador, cadena de responsabilidad (middleware y manejadores de error), caché del tablero en dos niveles (`common/cache_tablero.py`), adaptador/fachada, mapper, builder, máquina de estados, transacciones, caché, reintentos, chequeo de salud, envoltorio de respuesta, estado compartido, hooks, guardia de rutas, carga diferida, error boundary, auditoría transversal, implementaciones intercambiables (real/simulada).

Los patrones «derivados» (cliente-servidor, API REST, monolito modular, servicios independientes, integración externa, base compartida, migraciones, monorepo) salen de los hechos ya extraídos (`arquitectura.json`, `fuentes.json`) y no leen código otra vez.

## Lo que escribe el agente (opcional)

En `contenido.json → arquitectura` (formato en [contenido-json.md](contenido-json.md)):
- `patrones`: `{ "<id>": "frase" }` → se muestra como «**En este sistema.**» dentro de la ficha. Solo con lo que respalda la evidencia de `resumen.json → patrones` (nombres de clases, dependencias, cifras) y los specs; sirve para decir qué significa el patrón *aquí* (p. ej. qué clases base hay, qué guardias protegen qué). Nada genérico, nada que no conste.
- `patrones_intro`: reemplaza el párrafo introductorio.

En `ajustes.json → patrones` ([extraccion-y-ajustes.md](extraccion-y-ajustes.md)): `excluir: ["<id>"]` para quitar un falso positivo; `agregar: [{ nombre, tipo, capa, que_es, aporta, evidencia: [{ rotulo, texto }] }]` para un patrón que el detector no ve pero consta en el código o la documentación (sin `evidencia` con texto no se acepta).

## Límites

- Solo se lee a fondo JS/TS (y vue/svelte); en otros lenguajes solo coinciden las convenciones de nombres de archivo y clase.
- Un nombre no prueba el patrón: «Probable» lo dice. Si una ficha te parece un falso positivo, mira su evidencia y exclúyela con `ajustes.json`.
- La cantidad es de archivos (o de apariciones donde el rótulo lo dice), no de usos.
