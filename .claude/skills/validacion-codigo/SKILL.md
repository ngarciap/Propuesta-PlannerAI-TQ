---
name: validacion-codigo
description: Skill para validar que el código desarrollado cumpla con los estándares de ProdTQ (Frontend React y Backend FastAPI). Usar siempre antes de abrir un Pull Request o entregar código.
---

# Validación de Código Full-Stack

Este Skill actúa como punto de control de calidad para verificar que el desarrollo cumple con todos los estándares definidos en la arquitectura de referencia ProdTQ.

**Entrada esperada:** Código fuente de un microservicio FastAPI (Python), componentes React, o un Pull Request completo.

---

## ESPECIFICACIÓN

```bash
python scripts/validar_especificaciones.py   # con el .venv del API activado
```

- [ ] El validador termina sin errores (skill `especificacion-funcional`)
- [ ] Lo que cambió en el código cambió también en su `PAN` o `MOD`: pantallas, reglas, indicadores, rutas, roles, capturas
- [ ] Ningún ID se renumeró ni se borró; lo que ya no aplica quedó `retirado`
- [ ] Un `IND` operativo que cambió tiene su fila de historial y su `CV` actualizado
- [ ] Las advertencias de trazabilidad de los `PAN` y `MOD` en `desa` (casos sin prueba, `IND` sin citar) se resolvieron o se explican
      en el PR

---

## SEGURIDAD *(bloqueante)*

Un PR a `pruebas` o a `main` exige la auditoría de ciberseguridad de TQ sin hallazgos **CRÍTICOS** ni **ALTOS**. La hace el skill de la
organización `tq-ciber-audit-projectia` (en Claude Code, `/tq-ciber-audit-projectIA`), disponible en la cuenta de TQ: no se copia a este
repositorio, para que cada proyecto corra la versión vigente que mantiene Ciberseguridad.

- [ ] Auditoría corrida sobre el código del PR, después del último cambio
- [ ] Sin hallazgos CRÍTICOS ni ALTOS; los que hubo se corrigieron y la auditoría se volvió a correr
- [ ] Los MEDIOS y BAJOS que quedan están en el PR, cada uno corregido o con su razón
- [ ] El reporte va adjunto al PR

---

## BACKEND — Validación FastAPI

### 1. Estructura de Proyecto

- [ ] Cada funcionalidad está en `modules/[modulo]/` o `modules/[modulo]/[entidad]/`
- [ ] Cada feature tiene los archivos: `router.py`, `service.py`, `models.py` (si hay tablas propias), y `schemas.py`
- [ ] Imports desde la raíz del API (`core.`, `common.`, `auth.`, `modules.`)
- [ ] El router está registrado en `main.py` con el prefijo `/api`

### 2. Nombramiento

- [ ] Clases (SQLAlchemy Models, Pydantic Schemas, Services) en **PascalCase**
- [ ] Propiedades, variables y nombres de funciones en **snake_case**
- [ ] Archivos del módulo en **snake_case** (ej. `models.py`, `schemas.py`)
- [ ] Nombres de dominio en **español** (`Empresa`, `Empleado`); conceptos técnicos e infraestructura en inglés (`router`, `service`)

### 3. Modelo (SQLAlchemy) — Solo para CRUD/Mutación
*Nota: Excluido para vistas analíticas de lectura.*

- [ ] El modelo hereda de `AuditableBase` de `common/base_model.py`
- [ ] No se manipulan manualmente `creadoPor`, `creadoEn`, `actualizadoPor`, `actualizadoEn` (se llenan vía event listeners de SQLAlchemy)
- [ ] Atributo `__tablename__ = 'NombreTabla'` presente en el modelo
- [ ] Todo cambio de tabla, columna, índice o datos iniciales tiene su revisión de Alembic y el modelo coincide con ella (skill `migraciones-alembic`; `alembic check` sin diferencias)
- [ ] Las fechas usan `FechaHora` (`common/tipos_sql.py`); nunca `create_all()`

### 4. Schemas (Pydantic)

- [ ] Usa decoradores y tipos de validación de Pydantic (`Field`, `EmailStr`, etc.)
- [ ] Mensajes de validación o descripciones en **español**
- [ ] Campos documentados claramente para Swagger/OpenAPI

### 5. Service

- [ ] Opera sobre la sesión de SQLAlchemy que entrega `get_db` (`core/database.py`)
- [ ] Todos los métodos del servicio retornan instancias o diccionarios que coinciden con los esquemas de respuesta estándar
- [ ] No hay lógica de negocio compleja ni acceso a base de datos directo en el Router

### 6. Router — Endpoints y Autorización *(crítico)*

- [ ] Tag `tags=["NombreModulo"]` presente al instanciar o registrar el APIRouter
- [ ] Configura OpenAPI Swagger con el esquema de seguridad Bearer Token
- [ ] Las rutas CRUD usan nombres estandarizados en español:
  - `GET /obtenerregistros`
  - `GET /obtenerregistro/{id}`
  - `POST /crearregistro`
  - `PUT /actualizarregistro/{id}`
  - `DELETE /eliminarregistro/{id}`
- [ ] Rutas protegidas usan la dependencia `Depends(get_current_user)` (de `auth/jwt_bearer.py`)
- [ ] Rutas que deben ser públicas no incluyen la dependencia `Depends(get_current_user)`
- [ ] Endpoints que reciben archivos o hacen procesos pesados: `@limiter.limit(settings.BE_LIMITE_ESCRITURA)` y tope de tamaño con
  `BE_MAX_ARCHIVO_MB` revisado antes de leer el archivo entero
- [ ] Ningún error devuelve detalle interno al cliente (excepciones, texto del driver, rutas): el detalle va al log

---

## 📊 Módulos de Visualización BI (De Lectura)
*Módulos especiales de alto volumen analítico, dashboards o reportes.*

- [ ] **Bypass de CRUD**: El módulo no implementa los endpoints de mutación (`crearregistro`, etc.).
- [ ] **Bypass de Auditoría**: Las tablas analíticas o vistas en base de datos no requieren heredar de `AuditableBase` (son de solo lectura).
- [ ] **Contrato del tablero**: `POST /api/[Modulo]/tablero` con body Pydantic tipado, según la sección 5 de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).
- [ ] **Caché L1/L2**: Solo en fase OPT (respuesta > 500 ms): patrón de caché de dos niveles (`opt-backend-cache-l1l2`) en el service.
- [ ] **Bypass de Repositorio Estándar**: En frontend, el repositorio extiende `BaseRepository<never>` y define métodos propios que llaman a `requestJson` (`src/shared/services/api.helper.ts`) con `` `${this.baseUrl}/tablero` `` y `this.getAuthHeaders()`.
- [ ] **Reglas de cálculo**: división por cero, ratios no aditivos y períodos de comparación según las secciones 2 y 3 de [reglas-calculo-bi](../reglas-calculo-bi/SKILL.md).
- [ ] **Frontend del tablero (desde FASE DESA)**: sin `fetch` directo (archivos con `subir` y `descargar` de `BaseRepository`) ni cálculos sobre filas; el hook del módulo descarta respuestas superadas y agrupa cambios de filtro (`opt-frontend-dashboard-ligero`).

---

## FRONTEND — Validación React

### 1. Estructura Modular

- [ ] Feature ubicada en `src/modules/[feature]/`
- [ ] Subcarpetas presentes según necesidad: `pages/`, `services/`, `types/`, `components/`
- [ ] El módulo es autónomo; no depende de lógica de otro módulo

### 2. Service / Repositorio

- [ ] En un CRUD estándar, el repositorio extiende `BaseRepository<T>` (`src/core/repository/`) y el servicio extiende `BaseService<T>` (`src/core/service/`)
- [ ] El string pasado a `super('NombreEntidad')` coincide **exactamente** con la ruta o etiqueta principal del APIRouter del backend (Singular PascalCase)
- [ ] Las interfaces TypeScript del frontend coinciden con los Schemas Pydantic del backend

### 3. Roles y Control de Acceso *(crítico)*

- [ ] La identidad del producto es la del proyecto (README, «Renombrar la aplicación»): `VITE_APP_NOMBRE`, `Sidebar.tsx`, el título
  de `main.py` y el `name` de `package.json`, no los de la plantilla
- [ ] `src/auth/roles.ts` y `auth/roles.py` tienen los roles reales del proyecto (`ERPTQ.[NombreProyecto].[Rol]`) — no el marcador
  `NombreProyecto`
- [ ] Las rutas protegidas de acceso general usan `<RequireAuth allowedRoles={ALLOWED_ROLES}>` en `App.tsx`
- [ ] Cada pantalla restringida tiene los `roles` de su `PAN` en tres lugares: `RequireRol` en la ruta, `roles` en el ítem de menú y
      `exige_rol` en los endpoints que solo esos roles usan
- [ ] La UI condicional por rol usa `puedeVer()` / `isAdmin()` / `hasRole()` de `src/auth/roles.ts`, no comparaciones directas de strings
- [ ] `src/auth/roles.ts` y `auth/roles.py` tienen los mismos nombres de rol

### 4. `data-testid` *(crítico)*

- [ ] **Todos** los elementos interactivos tienen `data-testid`
- [ ] Formato: `<modulo>-<componente>-<elemento>[-<id>]` en **kebab-case** sin tildes, ñ ni caracteres especiales
- [ ] Los elementos dinámicos (filas de tabla, ítems de lista) usan **ID de negocio** como sufijo, no el índice del array (cuando hay ID disponible)
- [ ] Cubren todos los estados necesarios:
  - Estado de carga: `data-testid="[modulo]-loading"`
  - Estado de error: `data-testid="[modulo]-error"`
  - Estado vacío: `data-testid="[modulo]-empty"`
- [ ] Contenedores de sección tienen testid para scoping de tests: `data-testid="[modulo]-filters"`, `data-testid="[modulo]-table"`, `data-testid="[modulo]-chart"`, etc.
- [ ] No hay testids duplicados entre módulos (el prefijo de módulo los diferencia)
- [ ] `Table`, `Pagination` y `Modal` reciben `testId` con el prefijo del módulo (`testId="[modulo]-table"`)

### 5. Sistema de Diseño

- [ ] Usa variables/clases CSS del sistema de diseño (`text-primary`, `bg-gray-soft`, `text-gray-fore`, etc.)
- [ ] Sin colores hex ni `style={{ ... }}` en componentes; en opciones de ECharts, las constantes de `src/shared/constants/colors.ts`.
  La excepción es un valor que se calcula en tiempo de ejecución y no tiene clase de Tailwind, como el tamaño de `Icon.tsx`. Una sangría
  o un alto que dependen de un nivel acotado van con clases (`pl-4`, `max-h-[70vh]`), no con `style`
- [ ] Iconos exclusivamente con el componente `<Icon name="..." />` (Material Symbols)
- [ ] Diseño responsive (mobile-first con Tailwind CSS)

---

## Checklist de Aprobación Rápida

| Área | Verificación |
|---|---|
| Especificación | ¿`scripts/validar_especificaciones.py` sin errores y la especificación al día con el código? |
| Seguridad | ¿La auditoría `tq-ciber-audit-projectia` corrió sobre el código final sin CRÍTICOS ni ALTOS, y su reporte va en el PR? |
| ADO | Si `ado.modo` no es `ninguno`, ¿cada `PAN` y `MOD` que cambia tiene su Feature (sin `ado: pendiente`, skill `workitems-ado`) y el PR lo vincula? |
| Centro de Ayuda | Si cambió lo que ve el usuario en un `PAN` en `desa` u `operativo`, ¿`public/Centro-Ayuda.html` se regeneró (skill `centro-ayuda`) y su verificador está en verde? |
| Informe de producto | Si cambiaron roles, endpoints, tablas o un `PAN` en `desa` u `operativo` y el proyecto ya tiene `Recursos/Documentacion/Producto/PRODUCT.md`, ¿se regeneró (skill `documentacion-producto`) con `PRODUCT.md` y `PRODUCT.html` juntos y su verificador en verde? |
| Videos de entrenamiento | Si es una liberación a producción con cambios visibles y el proyecto tiene `Recursos/Videos/guiones/`, ¿se regrabaron los videos afectados (skill `generacion-video-explicativo`) con `verificar.py` en verde? Corre con el entorno del skill, `temp/videos/.venv`; si no existe, se crea con su `requirements.txt` previa autorización del usuario |
| Backend estructura | ¿Módulo en `modules/[modulo]/` con `router.py`, `service.py`, `schemas.py`? |
| Backend endpoints | ¿Nombres de endpoints en español (CRUD) o `POST /tablero` (Visualización)? |
| Backend autorización | ¿`Depends(get_current_user)` en cada router protegido? |
| Backend modelo | ¿Hereda de `AuditableBase` (CRUD) o de `Base` (Fact/Dim analíticas)? ¿Tiene su revisión de Alembic? |
| Frontend repositorio | ¿Extiende `BaseRepository` y el nombre coincide con APIRouter backend? |
| Frontend roles | ¿`roles.ts` actualizado con nombres reales? ¿Rutas protegidas con `allowedRoles`? |
| Frontend data-testid | ¿Todos los interactivos y contenedores tienen testid en formato correcto? |
| Frontend diseño | ¿Usa tokens CSS y componente `<Icon />`, sin hex ni estilos inline? |
| Comentarios | ¿Solo donde el código no se explica solo, según `AGENTS.md`? |
| Dependencias | ¿Las nuevas del backend están en `requirements.in`/`requirements-dev.in` con los `.txt` regenerados (README del API)? ¿Las del frontend con versión exacta en `package.json` y el `package-lock.json` actualizado? |
| Pruebas backend | ¿`pytest` pasa, incluida `tests/test_autorizacion.py`? ¿Los services nuevos tienen prueba con `sesion_bd` y pasa `pytest -m integracion`? |
| Pruebas frontend | ¿`npm test` y `npm run build` pasan? |
| Informe de pruebas | ¿`informes/<cambio>/informe.html` está actualizado con el último código (skill `informe-pruebas`), su veredicto no es *No aprobado* y su trazabilidad no deja casos sin prueba? |
