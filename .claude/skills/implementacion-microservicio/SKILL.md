---
name: implementacion-microservicio
description: Skill para guiar la creación o modificación de microservicios full-stack en ProdTQ (Frontend React + Backend Python/FastAPI), desde el requerimiento (funcionalidad, modelo de datos y roles) hasta el módulo registrado en el backend y en el menú. Usar al iniciar cualquier funcionalidad full-stack nueva, al crear una entidad CRUD o un módulo completo, o al modificar un microservicio existente.
---

# Implementación de Microservicio Full-Stack

Este Skill guía el desarrollo de microservicios **full-stack** con la arquitectura de la plantilla, en el Frontend (React) y en el Backend (Python/FastAPI).

## Contexto de Proyectos

- **`<Proyecto>.API`** (Backend): Python + FastAPI + SQLAlchemy + SQL Server (puerto 8001). Los imports parten de la raíz del API: `core.`, `common.`, `auth.`, `modules.`.
- **`<Proyecto>.WEB`** (Frontend): React + Vite + TypeScript + Tailwind CSS (puerto 4200, con proxy de `/api` al 8001).

Módulos de referencia ya implementados: `modules/healthcheck/` (backend) y `src/modules/healthcheck/` (frontend).

## Entrada requerida

Un `PAN` de tipo `proceso` o `configuracion` en estado `desa` (skill `especificacion-funcional`), con su `MOD`. De él sale todo lo que
se implementa:

| Especificación | Implementación |
|---|---|
| `roles` del frontmatter | Guardas de la ruta y del menú, y dependencias de autorización del router |
| `ruta` y `codigo` | Ruta en `App.tsx` y `menuItems.tsx`, y carpetas del módulo |
| **Qué puede hacer** de cada sección | Un endpoint por acción |
| **Escribe** | Las entidades y su modelo de datos (campos, relaciones y cardinalidad en el `MOD`) |
| `RN` | Validaciones en `schemas.py` o en el service; la regla se cita en el nombre de la prueba de su `CA`, no en un comentario |
| **Si falla** | Respuestas de error y mensajes, tal cual los dice el `PAN` |
| `CA` | Pruebas con el caso en el nombre (`test_ca_02_03_…`, `it('CA-02-03 …')`) |
| **Captura** | `data-testid` del contenedor de la sección |

Si el `PAN` no responde algo que la implementación necesita, se pregunta y se escribe en el `PAN` como `RN` antes de implementarlo;
no se decide en el código. Según el alcance, el checklist cambia:

| Alcance | Ajuste |
|---|---|
| Solo lectura | Sin esquemas `Create`/`Update` ni endpoints de mutación; sin formulario |
| Solo algunos roles | Ruta envuelta en `RequireRol`, ítem de menú con `roles` y endpoints con `exige_rol` |
| Endpoint público | Ese endpoint no declara `Depends(get_current_user)` |
| Varias entidades relacionadas | Checklist de backend por entidad; en el frontend, los tipos reflejan las relaciones |
| Visualización BI | No es CRUD: ver la sección "Módulos de Visualización BI" y el Escenario 2 de `AGENTS.md` |

---

## Checklist de Implementación Backend (FastAPI)

Para **cada nueva entidad** implementar en orden:

- [ ] **1. Model** — `modules/[entidad]/models.py` (modelo SQLAlchemy heredando de `AuditableBase`)
- [ ] **2. Migración** — revisión de Alembic para la tabla nueva o modificada, con el skill `migraciones-alembic`
- [ ] **3. Schemas** — `modules/[entidad]/schemas.py` (schemas de Pydantic para creación, actualización y respuesta)
- [ ] **4. Service** — `modules/[entidad]/service.py` (métodos CRUD sobre la sesión de SQLAlchemy)
- [ ] **5. Router** — `modules/[entidad]/router.py` (endpoints estándar con `get_db` y `get_current_user`)
- [ ] **6. Registro de Router** — `app.include_router(..., prefix="/api")` en `main.py`

Los módulos CRUD necesitan base de datos (`BE_USE_MOCK=BACK_DB`): con `BACK_MOCK`, `get_db` entrega `None` y no se aplican migraciones.

Un proceso que escribe (cargue, parametrización) agrega a `scripts/datos_demo.py` lo que necesita para mostrarse y probarse sobre la
base de pruebas (`AGENTS.md`, «Datos de demostración»): sus tablas y su historial inicial en `TABLAS` y `filas`; en `reiniciar`, cómo
deshacer lo que escribe, para que cada corrida del E2E, las capturas y los videos empiece igual; y sus archivos de entrada sintéticos
(uno válido y uno por cada rechazo de sus `CA`) en `<Proyecto>.WEB/tests/e2e/datos/`.

Todo endpoint ya cuenta para el límite general por IP (`BE_LIMITE_GENERAL`, dependencia global de `main.py`). Un endpoint que recibe
un archivo o hace un proceso pesado lleva además `@limiter.limit(settings.BE_LIMITE_ESCRITURA)` (de
`core/limites.py`, con `request: Request` en la firma) y revisa el tamaño con `settings.BE_MAX_ARCHIVO_MB` antes de leer el archivo
entero (413), como `modules/parquet_upload/router.py`.

---

## BACKEND — Estándares FastAPI

### 1. Modelos Auditados (`AuditableBase`)

Toda entidad transaccional hereda de `AuditableBase` (`common/base_model.py`). Los campos de auditoría (`creadoPor`, `creadoEn`, `actualizadoPor`, `actualizadoEn`) los llenan los event listeners de SQLAlchemy a partir del usuario del request; no se asignan a mano.

Los tipos de columna siguen la tabla del skill `migraciones-alembic`: `Unicode` para texto, `FechaHora` para fecha y hora, `BigInteger` con `Identity()` para la llave generada por la base.

```python
from sqlalchemy import BigInteger, Boolean, Column, Identity, Unicode

from common.base_model import AuditableBase


class NombreEntidad(AuditableBase):
    __tablename__ = "NombreEntidad"

    id = Column(BigInteger, Identity(), primary_key=True)
    nombre = Column(Unicode(200), nullable=False)
    isActive = Column(Boolean, nullable=False, default=True)
```

### 2. Schemas de Pydantic con validación

```python
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class NombreEntidadBase(BaseModel):
    nombre: str = Field(..., min_length=1, max_length=200, description="Nombre descriptivo de la entidad")
    isActive: bool = Field(default=True, description="Estado de activación")


class NombreEntidadCreate(NombreEntidadBase):
    pass


class NombreEntidadUpdate(BaseModel):
    nombre: Optional[str] = Field(None, min_length=1, max_length=200)
    isActive: Optional[bool] = None


class NombreEntidadResponse(NombreEntidadBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    creadoPor: Optional[str] = None
    creadoEn: Optional[datetime] = None
    actualizadoPor: Optional[str] = None
    actualizadoEn: Optional[datetime] = None
```

### 3. Service

```python
from typing import Optional, Sequence

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.nombre_entidad.models import NombreEntidad
from modules.nombre_entidad.schemas import NombreEntidadCreate, NombreEntidadUpdate


class NombreEntidadService:
    @staticmethod
    def find_all(db: Session) -> Sequence[NombreEntidad]:
        return db.scalars(select(NombreEntidad)).all()

    @staticmethod
    def find_one(db: Session, id_val: int) -> Optional[NombreEntidad]:
        return db.get(NombreEntidad, id_val)

    @staticmethod
    def create(db: Session, schema: NombreEntidadCreate) -> NombreEntidad:
        entidad = NombreEntidad(**schema.model_dump())
        db.add(entidad)
        db.commit()
        db.refresh(entidad)
        return entidad

    @staticmethod
    def update(db: Session, id_val: int, schema: NombreEntidadUpdate) -> Optional[NombreEntidad]:
        entidad = db.get(NombreEntidad, id_val)
        if entidad is None:
            return None
        for campo, valor in schema.model_dump(exclude_unset=True).items():
            setattr(entidad, campo, valor)
        db.commit()
        db.refresh(entidad)
        return entidad

    @staticmethod
    def remove(db: Session, id_val: int) -> bool:
        entidad = db.get(NombreEntidad, id_val)
        if entidad is None:
            return False
        db.delete(entidad)
        db.commit()
        return True
```

### 4. Router Estandarizado con Autorización

Los endpoints se protegen con `Depends(get_current_user)` (`auth/jwt_bearer.py`), que exige un Bearer token JWT válido; con `BE_AUTH_DISABLED=true` simula un administrador. Un endpoint público simplemente no declara esa dependencia (ver `GET /HealthCheck/ping`).

Los errores se lanzan como `HTTPException`: el manejador global de `main.py` los convierte al formato de `ApiResponse`. Las respuestas de `PUT` y `DELETE` llevan un booleano en `data`, que es lo que espera `BaseRepository` en el frontend.

```python
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from auth.jwt_bearer import get_current_user
from core.database import get_db
from core.response import ApiResponse
from modules.nombre_entidad.schemas import NombreEntidadCreate, NombreEntidadResponse, NombreEntidadUpdate
from modules.nombre_entidad.service import NombreEntidadService

router = APIRouter(prefix="/NombreEntidad", tags=["NombreEntidad"])


@router.get("/obtenerregistros", response_model=ApiResponse[List[NombreEntidadResponse]])
def obtener_registros(db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    return ApiResponse.ok(data=NombreEntidadService.find_all(db))


@router.get("/obtenerregistro/{id}", response_model=ApiResponse[NombreEntidadResponse])
def obtener_registro(id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    entidad = NombreEntidadService.find_one(db, id)
    if entidad is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registro no encontrado")
    return ApiResponse.ok(data=entidad)


@router.post("/crearregistro", response_model=ApiResponse[NombreEntidadResponse])
def crear_registro(
    schema: NombreEntidadCreate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    return ApiResponse.ok(data=NombreEntidadService.create(db, schema), message="Registro creado exitosamente")


@router.put("/actualizarregistro/{id}", response_model=ApiResponse[bool])
def actualizar_registro(
    id: int,
    schema: NombreEntidadUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user),
):
    if NombreEntidadService.update(db, id, schema) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registro no encontrado")
    return ApiResponse.ok(data=True, message="Registro actualizado exitosamente")


@router.delete("/eliminarregistro/{id}", response_model=ApiResponse[bool])
def eliminar_registro(id: int, db: Session = Depends(get_db), current_user: dict = Depends(get_current_user)):
    if not NombreEntidadService.remove(db, id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Registro no encontrado")
    return ApiResponse.ok(data=True, message="Registro eliminado exitosamente")
```

Registro en `main.py`, junto a los demás routers:

```python
from modules.nombre_entidad.router import router as nombre_entidad_router

app.include_router(nombre_entidad_router, prefix="/api")
```

---

## Checklist de Implementación Frontend (React)

Para **cada nueva funcionalidad** implementar en orden:

- [ ] **1. Types** — `src/modules/[feature]/types/[feature].types.ts`
- [ ] **2. Service** — `src/modules/[feature]/services/[Feature]Service.ts` (repositorio que extiende `BaseRepository` + servicio que extiende `BaseService`)
- [ ] **3. Hook** — `useEntity` de `src/shared/hooks/useEntity.ts`, o uno específico si la lógica lo requiere
- [ ] **4. Page/Component** — `src/modules/[feature]/pages/[Feature]Page.tsx` con `data-testid` en todos los elementos interactivos
- [ ] **5. Ruta** — registrar en `src/App.tsx` dentro de `<RequireAuth allowedRoles={ALLOWED_ROLES}>`
- [ ] **6. Menú** — agregar ítem en `menuItems` de `src/components/Layout/menuItems.tsx`, con los `roles` del `PAN` si la restringe

---

## FRONTEND — Estándares React

### 1. Estructura modular

```
src/modules/[feature]/
├── pages/          ← Vistas (listado, formulario)
├── services/       ← Repositorio (BaseRepository) y servicio (BaseService)
├── types/          ← Interfaces TypeScript
└── components/     ← Componentes específicos del módulo (si aplica)
```

### 2. Repositorio y servicio

El string de `super(...)` es el `prefix` del `APIRouter` del backend, sin la barra. `useEntity` recibe el servicio, no el repositorio.
Un proceso que sube un archivo usa `this.subir<Respuesta>('cargar', { archivo })` y uno que entrega uno (la plantilla vacía, una
exportación) usa `this.descargar('plantilla')`, que devuelve un `Blob`; nunca `fetch` directo.

```typescript
import { BaseRepository } from '../../../core/repository/BaseRepository';
import { BaseService } from '../../../core/service/BaseService';
import type { NombreEntidad } from '../types/nombre-entidad.types';

class NombreEntidadRepository extends BaseRepository<NombreEntidad> {
    constructor() {
        super('NombreEntidad');
    }
}

class NombreEntidadService extends BaseService<NombreEntidad> {
    constructor() {
        super(new NombreEntidadRepository());
    }
}

export const nombreEntidadService = new NombreEntidadService();
```

```typescript
import { useEntity } from '../../../shared/hooks/useEntity';
import { nombreEntidadService } from '../services/NombreEntidadService';

const { data, loading, error, loadAll, save, remove } = useEntity(nombreEntidadService);
```

### 3. Roles y control de acceso

Los roles del proyecto se definen en `src/auth/roles.ts`. Actualizar `ROLES` y `ALLOWED_ROLES` con los nombres reales registrados en el Componente de Seguridad (IdentityServer).

```typescript
export const ROLES = {
    ADMIN: 'ERPTQ.NombreProyecto.Administrador',
    USER:  'ERPTQ.NombreProyecto.Usuario',
} as const;

export const ALLOWED_ROLES: string[] = [ROLES.ADMIN, ROLES.USER];
```

**Pantalla restringida por rol.** Los `roles` del frontmatter del `PAN` van en tres lugares: la ruta, el menú y el backend. Sin `roles`,
la pantalla es de todos los roles de la aplicación.

```tsx
// App.tsx — RequireRol muestra «Sin permiso» dentro del layout
<Route path="configuracion" element={<RequireRol roles={[ROLES.ADMIN]}><ConfiguracionPage /></RequireRol>} />

// menuItems.tsx — el Sidebar oculta lo que el rol no puede ver (puedeVer de src/auth/roles.ts)
{ title: 'Configuración', icon: <Icon name="settings" size={20} />, path: '/configuracion', roles: [ROLES.ADMIN] }
```

```python
# router.py — 403 si el usuario no tiene ninguno de los roles
from auth.jwt_bearer import exige_rol
from auth.roles import ADMINISTRADOR

@router.post("/confirmar")
def confirmar(datos: ConfirmarRequest, usuario: dict = Depends(exige_rol(ADMINISTRADOR))): ...
```

Con la autenticación desactivada, `VITE_AUTH_DISABLED_ROLES` y `BE_AUTH_DISABLED_ROLES` simulan un rol (nombres completos separados por
coma; vacías, todos los roles). Ambas llevan la misma lista para que la pantalla y los 403 coincidan.

**UI condicional por rol** dentro de un componente:

```typescript
import { useAuth } from '../../auth/useAuth';
import { isAdmin, hasRole, ROLES } from '../../auth/roles';

const { authData } = useAuth();

{isAdmin(authData.roles) && <button>Acción solo Admin</button>}
{hasRole(authData.roles, ROLES.USER) && <span>Contenido Usuario</span>}
```

### 4. Regla obligatoria de `data-testid`

**Todo elemento interactivo o identificable visualmente DEBE tener `data-testid`.**

Formato: `<modulo>-<componente>-<elemento>[-<identificador>]` en kebab-case sin tildes, ñ ni caracteres especiales.

```typescript
<div data-testid="contratos-filters">

<input data-testid="contratos-filters-nombre" />
<select data-testid="contratos-filters-estado" />

<button data-testid="contratos-form-guardar-button">Guardar</button>
<button data-testid="contratos-form-cancelar-button">Cancelar</button>

{contratos.map(c => (
    <tr key={c.id} data-testid={`contratos-table-row-${c.id}`}>
        <td data-testid={`contratos-table-row-${c.id}-nombre`}>{c.nombre}</td>
    </tr>
))}

<div data-testid="contratos-loading">Cargando...</div>
<div data-testid="contratos-error">Error al cargar</div>
<div data-testid="contratos-empty">Sin registros</div>
```

Los componentes de `src/components/Common/` (`Table`, `Pagination`, `Modal`) reciben el prefijo en `testId` y derivan de él los de sus
partes: `<Table testId="contratos-table" ...>` produce `contratos-table-row-<id>`, `contratos-table-row-<id>-edit`, `contratos-table-empty`.

---

## Módulos de Visualización BI vs. CRUD Estándar

En proyectos BI la arquitectura cambia para soportar altos volúmenes de datos y respuestas rápidas:

1. **Sin CRUD ni auditoría**: las tablas analíticas (Fact y Dim) heredan de `Base`, no de `AuditableBase`, y el router no expone endpoints de mutación. Igual nacen y cambian con revisiones de Alembic.
2. **POST para consultas con filtros complejos**: el tablero se expone como `POST /api/[Modulo]/tablero`, con los filtros multi-valor en el body JSON. Así se evitan los límites de longitud de la URL y el parseo de arreglos en query string.
3. **Caché en el backend (L1/L2)**: solo en la fase OPT, cuando la respuesta supera 500 ms (skill `opt-backend-cache-l1l2`).
4. **Repositorio sin CRUD en frontend**: el repositorio extiende `BaseRepository<never>` y define métodos propios que llaman a `requestJson` (`src/shared/services/api.helper.ts`) con `this.baseUrl` y `this.getAuthHeaders()`; ver `src/modules/parquet_upload/services/ParquetUploadService.ts`. El componente no usa `useEntity`: gestiona su propio estado o un hook específico, sin cálculos pesados en el navegador.

---

## Lineamientos Críticos

- **Naming Backend**: Routers en Singular PascalCase. Endpoints CRUD en minúsculas y español (ej: `obtenerregistros`); en visualización BI, `POST /tablero` (contrato en la skill `reglas-calculo-bi`).
- **Pydantic Schemas**: anotaciones de tipo y `Field` para validar la entrada y definir el contrato de salida.
- **Auditoría**: en CRUD no se asignan `creadoPor`/`actualizadoPor`; los llena el event listener de SQLAlchemy. En BI no aplica.
- **Esquema**: todo cambio de tabla, columna o índice va en una revisión de Alembic (skill `migraciones-alembic`); nunca `create_all()`.
- **Autorización Backend**: todo endpoint lleva `Depends(get_current_user)`, salvo los explícitamente públicos (como `/HealthCheck/ping`).
- **Autorización**: rutas restringidas con `RequireRol`, ítems del Sidebar con `roles` y endpoints con `exige_rol`, los tres con los roles del `PAN`.
- **data-testid**: obligatorio en todos los elementos interactivos y contenedores estructurales. Sin excepción.
- **Responsive**: frontend mobile-first con Tailwind CSS.
- **Tipado**: las interfaces TypeScript coinciden exactamente con los Schemas Pydantic de respuesta.
