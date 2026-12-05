# Documentación Técnica - Plantilla Frontend ERPTQ

## Tabla de Contenidos
- [Visión General](#visión-general)
- [Arquitectura del Sistema](#arquitectura-del-sistema)
- [Stack Tecnológico](#stack-tecnológico)
- [Estructura del Proyecto](#estructura-del-proyecto)
- [Sistema de Diseño](#sistema-de-diseño)
- [Componentes Principales](#componentes-principales)
- [Autenticación y Autorización](#autenticación-y-autorización)
- [Enrutamiento y Navegación](#enrutamiento-y-navegación)
- [Servicios y APIs](#servicios-y-apis)
- [Configuración y Construcción](#configuración-y-construcción)
- [Guías de Desarrollo](#guías-de-desarrollo)
- [Buenas Prácticas](#buenas-prácticas)

---

## Visión General

El **Plantilla Frontend ERPTQ** es una aplicación web moderna construida con React, TypeScript, Vite y Tailwind CSS v4. Sirve como base para el desarrollo de módulos del sistema empresarial ERPTQ, proporcionando una arquitectura sólida, un sistema de diseño consistente y autenticación centralizada.

### Objetivos del Proyecto
- Proporcionar una plantilla reutilizable para nuevos módulos del sistema ERPTQ
- Garantizar consistencia visual y de experiencia de usuario en todos los módulos
- Implementar autenticación segura mediante OIDC (OpenID Connect)
- Ofrecer una arquitectura escalable y mantenible
- Facilitar el desarrollo rápido mediante componentes reutilizables

### Características Principales
- ✅ Diseño responsive y mobile-first
- ✅ Autenticación OIDC con IdentityServer
- ✅ Sistema de diseño completo con tokens de color y tipografía
- ✅ Navegación dinámica con breadcrumbs
- ✅ Panel de notificaciones
- ✅ Componentes de layout reutilizables
- ✅ TypeScript para type-safety
- ✅ Configuración optimizada de Vite para desarrollo rápido

---

## Arquitectura del Sistema

### Patrón Arquitectónico

La aplicación sigue una **arquitectura de componentes basada en React** con las siguientes capas:

```mermaid
graph TB
    A[App.tsx - Router Principal] --> B[AuthProvider]
    B --> C[RequireAuth]
    C --> D[MainLayout]
    D --> E[Header]
    D --> F[Sidebar]
    D --> G[Content Area - Outlet]
    G --> H[Pages/Modules]
    H --> I[Services/APIs]
    
    style A fill:#2559BF,color:#fff
    style B fill:#147AA0,color:#fff
    style D fill:#193A73,color:#fff
    style H fill:#6800A9,color:#fff
```

### Flujo de Datos

```mermaid
graph LR
    A[Usuario] -->|Interacción| B[Componente UI]
    B -->|Evento| C[Service Layer]
    C -->|HTTP Request| D[Backend API]
    D -->|Response| C
    C -->|Estado| B
    B -->|Render| A
    
    E[AuthContext] -.->|Provee Auth Data| B
    F[Router] -.->|Navegación| B
```

### Principios de Diseño

1. **Separación de Responsabilidades**: Componentes de UI, lógica de negocio y servicios están separados
2. **Componentes Reutilizables**: Layout, iconos y elementos comunes son componentizados
3. **Context API**: Gestión de estado de autenticación mediante React Context
4. **Type Safety**: TypeScript garantiza tipos en toda la aplicación
5. **Mobile-First**: Diseño responsive que prioriza dispositivos móviles

---

## Stack Tecnológico

Las versiones exactas están en `package.json` y `package-lock.json`. Una dependencia nueva se agrega con versión exacta: `npm install --save-exact <paquete>` (`-D` si es de desarrollo). No se usa `.npmrc` para esto: está ignorado porque guarda tokens del registro.

### Core Technologies

| Tecnología | Propósito |
|:-----------|:----------|
| **React** | Framework UI principal |
| **TypeScript** | Type safety y mejor DX |
| **Vite** | Build tool y dev server |
| **React Router DOM** | Enrutamiento SPA |
| **Tailwind CSS** | Framework de estilos |

### Authentication & Security

| Tecnología | Propósito |
|:-----------|:----------|
| **oidc-client-ts** | Cliente OIDC para autenticación |

### UI & Icons

| Tecnología | Propósito |
|:-----------|:----------|
| **Google Material Symbols** | Única biblioteca de iconos, vía el componente `<Icon name="..." />` |

### Utilidades

| Tecnología | Propósito |
|:-----------|:----------|
| **echarts** | Motor de gráficas BI (bar, line, pie, gauge, heatmap…) |
| **echarts-for-react** | Wrapper React para ECharts — componente `ReactECharts` |
| **react-hot-toast** | Notificaciones toast |

### Development Tools

| Herramienta | Propósito |
|:------------|:----------|
| **ESLint** | Linting de código |
| **TypeScript ESLint** | Reglas de linting TypeScript |
| **PostCSS** | Procesamiento de CSS |
| **Autoprefixer** | Prefijos CSS para compatibilidad entre navegadores |
| **@playwright/test** | Pruebas E2E automatizadas |

---

## Estructura del Proyecto

### Árbol de Directorios

```
<Proyecto>.WEB/
├── src/                        # Código fuente
│   ├── assets/                # Imágenes y recursos
│   │   └── logo.png           # Logo de la aplicación
│   ├── auth/                  # Autenticación OIDC
│   │   ├── AuthContext.tsx    # Context de autenticación
│   │   ├── RequireAuth.tsx    # HOC de protección de rutas
│   │   └── oidc.ts            # Configuración OIDC
│   ├── components/            # Componentes reutilizables
│   │   ├── Common/            # Componentes comunes
│   │   │   └── Icon.tsx       # Componente de iconos
│   │   └── Layout/            # Componentes de layout
│   │       ├── Header.tsx     # Barra superior
│   │       ├── MainLayout.tsx # Layout principal
│   │       ├── menuItems.tsx  # Ítems del menú lateral (aquí se agrega un módulo nuevo)
│   │       └── Sidebar.tsx    # Barra lateral de navegación
│   ├── modules/               # Módulos funcionales (Feature-Driven)
│   │   └── healthcheck/       # Módulo de referencia incluido en el boilerplate
│   │       ├── pages/
│   │       │   └── HealthCheckPage.tsx
│   │       ├── services/
│   │       │   └── HealthCheckService.ts
│   │       └── types/
│   │           └── healthcheck.types.ts
│   ├── core/                  # Clases base — siempre extender
│   │   ├── repository/
│   │   │   └── BaseRepository.ts  # Repositorio HTTP base
│   │   └── service/
│   │       └── BaseService.ts     # Servicio base
│   ├── pages/                 # Páginas globales (errores, auth)
│   │   ├── AccessDenied.tsx
│   │   ├── AuthCallback.tsx
│   │   └── LoggedOut.tsx
│   ├── shared/                # Recursos compartidos transversales
│   │   ├── constants/
│   │   │   └── colors.ts      # Paleta para ECharts (espejo de index.css)
│   │   ├── hooks/
│   │   │   └── useEntity.ts
│   │   └── services/
│   │       └── api.helper.ts  # Helper central de API
│   ├── App.css               # Estilos de App
│   ├── App.tsx               # Componente raíz (Router limpio)
│   ├── index.css             # Estilos globales + Design System
│   └── main.tsx              # Entry point
├── eslint.config.js           # Configuración ESLint v9
├── index.html                 # HTML principal
├── package.json               # Dependencias (React 19, Vite 7)
├── postcss.config.js          # Configuración PostCSS
├── tsconfig.json              # Configuración TypeScript raíz
├── tsconfig.app.json          # Configuración TypeScript app
├── tsconfig.node.json         # Configuración TypeScript node
└── vite.config.ts             # Configuración Vite + Proxy Dev
```

### Organización de Componentes

#### `/src/modules/` (Feature-Driven)

Cada módulo funcional vive en su propia carpeta bajo `src/modules`.
Dentro de cada módulo se organizan subcarpetas fijas: `pages/`, `services/`, `types/` (y opcionalmente `hooks/`, `components/`).
Esto evita la contaminación de carpetas globales y facilita el escalamiento.

**Estructura fija de todo módulo**:
```
src/modules/<feature>/
  ├── pages/           # Páginas del módulo
  ├── services/        # Servicios (extender BaseService/BaseRepository)
  └── types/           # Interfaces y tipos TypeScript
```

#### `/src/core/` (Clases Base — Siempre Extender)

**REGLA**: Todo servicio y repositorio **debe** extender las clases base de `src/core/`. No reimplementar `fetch`/`axios` directamente en los módulos.

- **`BaseRepository`**: Encapsula las peticiones HTTP (GET, POST, PUT, DELETE) con manejo de token, URL base y `ApiResponse`.
- **`BaseService`**: Orquesta la lógica de negocio sobre el repositorio. Provee métodos estándar de CRUD.

```typescript
// ✅ Correcto
class ProductoRepository extends BaseRepository<Producto> {
  constructor() { super('productos'); }
}
class ProductoService extends BaseService<Producto> {
  constructor() { super(new ProductoRepository()); }
}
export const productoService = new ProductoService();

// ❌ Incorrecto — no llames fetch directamente en el módulo
fetch(`${API_URL}/productos`, { headers: { Authorization: `Bearer ${token}` } })
```

#### `/src/shared/`

Contiene recursos transversales a toda la aplicación:
- **services/api.helper.ts**: Helper centralizado para comunicación con el Backend. Maneja automáticamente la construcción de URLs, headers de autenticación y desempaquetado de `ApiResponse`.

---

## Sistema de Diseño

El sistema de diseño está completamente definido en `src/index.css` y documentado en `README.md`. Garantiza consistencia visual en toda la aplicación.

### Tipografía

**Fuente principal**: Open Sans (Google Fonts)

#### Jerarquía Tipográfica

| Elemento | Tamaño | Peso | Línea | Uso |
|:---------|:-------|:-----|:------|:----|
| **H1** | 28px (1.75rem) | 500 | 1.2 | Títulos de página |
| **H2** | 24px (1.5rem) | 700 | 1.3 | Encabezados de sección |
| **H3** | 20px (1.25rem) | 700 | 1.4 | Títulos de tarjeta |
| **H4** | 18.4px (1.15rem) | 700 | 1.5 | Subsecciones |
| **H5** | 16px (1rem) | 700 | 1.5 | Encabezados pequeños |
| **H6** | 13.6px (0.85rem) | 700 | 1.5 | Etiquetas/Leyendas |
| **p** | 16px (1rem) | 500 | 1.6 | Texto de cuerpo |
| **button** | 14.4px (0.9rem) | 500 | - | Botones |
| **small** | 12.8px (80%) | 400 | - | Metadatos |

**Uso en código**:
```tsx
<h1>Título Principal</h1>
<p className="text-smaller">Texto más pequeño</p>
```

### Paleta de Colores

Todos los colores están definidos como CSS variables en `@theme`:

#### Colores Primarios

| Token | Valor | Uso |
|:------|:------|:----|
| `primary` | #2559BF | Color de marca principal |
| `primary-soft` | #DAE2FF | Fondos de baja prominencia |
| `primary-pale` | #F5F7FF | Fondos sutiles |
| `primary-fore` | #0E2443 | Texto sobre fondos primarios |
| `primary-deep` | #00388B | Estados hover/activos |

#### Colores Secundarios

| Token | Valor | Uso |
|:------|:------|:----|
| `secondary` | #193A73 | Acciones secundarias |
| `secondary-soft` | #D2E2F7 | Fondos secundarios |
| `secondary-pale` | #F2F6FD | Fondos sutiles |
| `secondary-fore` | #081A3A | Texto sobre secundarios |
| `secondary-deep` | #153160 | Estados hover/activos |

#### Colores de Acento

| Token | Valor | Uso |
|:------|:------|:----|
| `accent` | #147AA0 | Destacados, CTAs |
| `accent-soft` | #C6E7FE | Fondos de acento |
| `accent-pale` | #E2F3FE | Fondos sutiles |
| `accent-fore` | #093246 | Texto sobre acentos |
| `accent-deep` | #00658C | Estados hover/activos |

#### Grises y Neutros

| Token | Valor | Uso |
|:------|:------|:----|
| `gray` | #5C5E67 | Texto de cuerpo, bordes |
| `gray-soft` | #EDEFF7 | Fondos |
| `gray-pale` | #FAFAFD | Filas alternas |
| `gray-fore` | #3A3B42 | Texto principal |
| `gray-deep` | #50525D | Encabezados |
| `lite` | #C9CBD1 | Estados deshabilitados |
| `default` | #3A3B42 | Color de texto por defecto |

#### Colores de Categorías

8 colores categóricos para clasificación:

| Color | Valor Principal | Uso |
|:------|:----------------|:----|
| `blue` | #009FDA | Categoría azul |
| `purple` | #6800A9 | Categoría morada |
| `teal` | #16AFB5 | Categoría turquesa |
| `lime` | #A8B400 | Categoría lima |
| `gold` | #E4BE00 | Categoría dorada |
| `cobalt` | #2559BF | Categoría cobalto |
| `slate` | #5C5E67 | Categoría pizarra |
| `berry` | #A90061 | Categoría baya |

Cada color tiene variantes `-soft` (fondo) y `-fore` (texto).

#### Colores de Estados

| Estado | Medio (gráficas) | Soft (Fondo) | Fore (Texto) | Uso |
|:-------|:-----------------|:-------------|:-------------|:----|
| `success` | #2E7D32 | #EEFCE2 | #002201 | Operaciones exitosas |
| `warning` | #C76B00 | #FFEBDB | #2E1500 | Advertencias |
| `error` | #EF4444 (`red`) | #FFDAD7 | #410004 | Errores |
| `info` | — | #F4F2FE | #150362 | Información |

El tono medio es para rellenos de gráficas (semáforo de un gauge, barras por estado): en ECharts se usa `SEMANTIC.success/warning/error`
de `src/shared/constants/colors.ts`. En texto y badges se usa la pareja `-soft`/`-fore`.

**Uso en código**:
```tsx
<div className="bg-primary text-white">Botón primario</div>
<div className="bg-success-soft text-success-fore">Éxito</div>
```

### Iconografía

**Biblioteca principal**: Google Material Symbols Outlined

**Componente**: `<Icon />` en [src/components/Common/Icon.tsx](src/components/Common/Icon.tsx)

**Iconos comunes**:
- `menu` - Menú hamburguesa
- `notifications` - Notificaciones
- `chevron_right` - Navegación
- `logout` - Cerrar sesión
- `settings` - Configuración
- `bar_chart`, `description`, `schema`, `cloud_upload` - Módulos

**Uso**:
```tsx
import { Icon } from '@/components/Common/Icon';

<Icon>menu</Icon>
<Icon className="text-primary">notifications</Icon>
```

### Layout Responsivo

**Estrategia**: Mobile-first

#### Breakpoints

- **Móvil**: < 768px
- **Tablet/Desktop**: ≥ 768px

#### Comportamientos

**Sidebar**:
- **Desktop**: Colapsable manualmente (solo íconos cuando colapsado)
- **Móvil**: Drawer/overlay con backdrop oscuro

**Header**:
- Muestra breadcrumbs dinámicos según la ruta actual
- Ajusta espaciado en móvil

**Contenido**:
- Padding responsivo: `p-2` en móvil, `p-4` en desktop

---

## Componentes Principales

### MainLayout

**Ubicación**: [src/components/Layout/MainLayout.tsx](src/components/Layout/MainLayout.tsx)

**Responsabilidades**:
- Gestiona estado de sidebar (collapsed/expanded)
- Detecta tamaño de pantalla (móvil vs desktop)
- Calcula breadcrumbs basados en ruta actual
- Actualiza `document.title` dinámicamente
- Renderiza Header, Sidebar, y panel de notificaciones
- Proporciona contenedor para rutas hijas mediante `<Outlet />`

**Estados**:
```typescript
const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
const [isMobile, setIsMobile] = useState(false);
const [isNotificationOpen, setNotificationOpen] = useState(false);
```

**Efectos**:
1. Detecta cambios de tamaño de ventana y ajusta sidebar
2. Actualiza título y breadcrumb al cambiar de ruta

### Header

**Ubicación**: [src/components/Layout/Header.tsx](src/components/Layout/Header.tsx)

**Centro de Ayuda**: el botón **?** (`layout-header-help-button`), junto a las notificaciones, abre `public/Centro-Ayuda.html` en otra
pestaña, en la sección del primer rol de la aplicación que tenga el usuario (`urlCentroAyuda` y `anclaRol` en
`src/shared/utils/centroAyuda.ts`). El manual es estático, sin JavaScript y con las capturas incrustadas; lo genera el skill
`centro-ayuda`. Mientras el proyecto no lo genere, la plantilla trae una versión provisional.

**Props**:
```typescript
interface HeaderProps {
  toggleSidebar: () => void;
  toggleNotifications: () => void;
  title: string;
}
```

**Características**:
- Muestra título/breadcrumb dinámico
- Botón de menú hamburguesa (toggle sidebar)
- Indicador de notificaciones con badge
- Dropdown de perfil de usuario con:
  - Nombre y email del usuario autenticado
  - Botón de logout

**Obtención de datos de usuario**:
```typescript
const { authData, signout } = useAuth();
// authData contiene: username, email, roles, accessToken, etc.
```

### Sidebar

**Ubicación**: [src/components/Layout/Sidebar.tsx](src/components/Layout/Sidebar.tsx)

**Props**:
```typescript
interface SidebarProps {
  isCollapsed: boolean;
  isMobile?: boolean;
  onClose?: () => void;
}
```

**Estructura del Menú**:

Definido en `menuItems` ([src/components/Layout/menuItems.tsx](src/components/Layout/menuItems.tsx)):

```typescript
export const menuItems: SidebarItem[] = [
  {
    title: 'Inicio',
    icon: <Icon name="home" />,
    path: '/',
  },
  // La estructura soporta anidación mediante 'children'
  /*
  {
    title: 'Módulo X',
    icon: <Icon name="category" />,
    children: [
      { title: 'Submódulo A', path: '/modulo-x/a' },
    ],
  },
  */
];
```

**Comportamientos**:
- Expansión/colapso de submenús
- Highlight de ruta activa mediante `NavLink`
- Muestra logo y branding
- Modo drawer en móvil con backdrop

**Uso de NavLink**:
```tsx
<NavLink 
  to={item.path} 
  className={({ isActive }) => 
    isActive ? 'bg-primary text-white font-bold' : 'text-gray'
  }
>
  {item.icon}
  {item.title}
</NavLink>
```

### Icon Component

**Ubicación**: [src/components/Common/Icon.tsx](src/components/Common/Icon.tsx)

Wrapper para Google Material Symbols que garantiza consistencia.

**Uso**:
```tsx
<Icon className="text-2xl">menu</Icon>
```

---

## Autenticación y Autorización

### Arquitectura de Autenticación

La aplicación usa **OpenID Connect (OIDC)** con **IdentityServer** como proveedor de identidad.

```mermaid
sequenceDiagram
    participant U as Usuario
    participant A as App React
    participant R as RequireAuth
    participant O as OIDC Client
    participant I as IdentityServer
    
    U->>A: Accede a ruta protegida
    A->>R: Renderiza RequireAuth
    R->>O: getUser()
    O-->>R: null (no autenticado)
    R->>O: signinRedirect()
    O->>I: Redirige a /authorize
    I->>U: Muestra login
    U->>I: Ingresa credenciales
    I->>A: Redirige a /auth/callback?code=...
    A->>O: signinRedirectCallback()
    O->>I: Intercambia code por tokens
    I-->>O: access_token, id_token
    O->>A: Usuario autenticado
    A->>R: Renderiza contenido protegido
```

### Configuración OIDC

**Archivo**: [src/auth/oidc.ts](src/auth/oidc.ts)

```typescript
export const userManager = new UserManager({
  authority: 'https://identity.tecnoquimicas.com',
  client_id: 'ERPTQ.TEMPLATE',
  redirect_uri: `${window.location.origin}/auth/callback`,
  post_logout_redirect_uri: `${window.location.origin}/logout`,
  response_type: 'code', // Authorization Code Flow + PKCE
  scope: 'openid profile roles ERP_TQ',
  automaticSilentRenew: false,
  revokeTokensOnSignout: true,
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
});
```

**Parámetros clave**:
- **authority**: URL del IdentityServer
- **client_id**: Identificador del cliente SPA
- **response_type**: `code` para Authorization Code Flow con PKCE (seguro para SPAs)
- **scope**: `openid profile roles ERP_TQ` - tokens solicitados
- **userStore**: `sessionStorage` (sesión no persiste al cerrar pestaña)

### AuthContext y Hook

**Archivos**: [src/auth/AuthContext.tsx](src/auth/AuthContext.tsx) (el `AuthProvider`) y [src/auth/useAuth.ts](src/auth/useAuth.ts)
(el contexto, sus tipos y `useAuth`)

**Provee**:
```typescript
interface AuthContextType {
  user: User | null;
  loading: boolean;
  signin: (returnUrl?: string) => Promise<void>;
  signout: () => Promise<void>;
  authData: AuthData;
}

interface AuthData {
  username: string | null;
  email: string | null;
  roles: string[];
  claims: Record<string, unknown>;
  accessToken: string | null;
  idToken: string | null;
}
```

**Hook de uso**:
```typescript
import { useAuth } from '../auth/useAuth';

const { user, authData, signin, signout } = useAuth();
console.log(authData.username, authData.email, authData.roles);
```

### RequireAuth HOC

**Archivo**: [src/auth/RequireAuth.tsx](src/auth/RequireAuth.tsx)

**Propósito**: Protege rutas que requieren autenticación

**Lógica**:
1. Si está cargando, muestra "Cargando..."
2. Si usuario autenticado, renderiza `children`
3. Si no autenticado y no hay flag `loggedOut`, inicia `signinRedirect`
4. Si flag `loggedOut` está activo, no redirige (evita auto-login después de logout)

**Uso**:
```tsx
<Route path="/" element={
  <RequireAuth>
    <MainLayout />
  </RequireAuth>
}>
  {/* Rutas protegidas */}
</Route>
```

### Flujo de Login

1. Usuario accede a ruta protegida sin sesión
2. `RequireAuth` detecta `user === null`
3. Guarda `returnUrl` en state
4. Llama `userManager.signinRedirect({ state: { returnUrl } })`
5. Redirige a IdentityServer
6. Usuario ingresa credenciales
7. IdentityServer redirige a `/auth/callback?code=...`
8. `AuthCallback` procesa el callback con `signinRedirectCallback()`
9. Usuario autenticado redirigido a la `returnUrl` original

### Flujo de Logout

**Archivo**: [src/pages/LoggedOut.tsx](src/pages/LoggedOut.tsx)

1. Usuario hace clic en "Cerrar sesión" en Header
2. `signout()` en AuthContext:
   - Marca `localStorage.setItem('loggedOut', 'true')`
   - Llama `userManager.removeUser()`
   - Llama `userManager.clearStaleState()`
   - Llama `userManager.signoutRedirect({ post_logout_redirect_uri: '/logout' })`
3. Redirige a IdentityServer `/connect/endsession`
4. IdentityServer redirige a `/logout`
5. `LoggedOut` página:
   - Elimina cookies del dominio
   - Limpia `sessionStorage` y `localStorage` de claves OIDC
   - Muestra mensaje "Sesión cerrada"
   - Botón "Iniciar sesión" que limpia flag `loggedOut` y redirige a `/`

**Nota**: El error `net::ERR_ABORTED` en `/connect/endsession` es normal - ocurre porque la navegación cancela la request al redirigir.

### Variables de Entorno y `.env.development.local`

`.env` trae los valores base con marcadores `#{VARIABLE}#` que el pipeline reemplaza en cada ambiente. Se leen con `leerEnv` de
`src/core/env.ts`, que trata un marcador sin reemplazar como vacío: en local, sin configurar nada, la API se llama por el proxy de Vite
y el login va contra el IdentityServer de desarrollo.

Para entrar sin login, crea `.env.development.local` en la raíz de `<Proyecto>.WEB/` (ignorado por git):

```ini
VITE_AUTH_DISABLED=true
```

No `.env.local`: Vite lo carga en todos los modos, también al correr las pruebas, y con `VITE_AUTH_DISABLED=true` fallan las de
`src/auth/`.

| Variable | Descripción | Local | Ambientes desplegados |
|----------|-------------|-------|------------|
| `VITE_AUTH_DISABLED` | `true` omite OIDC y usa un usuario simulado | `true` en `.env.development.local` | sin valor o `false` |
| `VITE_AUTH_DISABLED_ROLES` | Roles del usuario simulado, separados por coma; vacía, todos. La API lleva la misma lista en `BE_AUTH_DISABLED_ROLES` | para ver la aplicación como un rol | sin valor |
| `VITE_API_BASE_URL` | URL base de la API | vacía: proxy de Vite al 8001 (otro puerto con `VITE_API_PORT` como variable de proceso) | la del App Service del backend |
| `VITE_OIDC_*` | Autoridad, client id, rutas y scopes de OIDC | vacías: valores de desarrollo de `src/auth/oidc.ts` | las del ambiente |

---

## Enrutamiento y Navegación

### Configuración de Rutas

**Archivo**: [src/App.tsx](src/App.tsx)

```tsx
<BrowserRouter>
  <Routes>
    {/* Rutas protegidas */}
    <Route path="/" element={<RequireAuth><MainLayout /></RequireAuth>}>
      {/* Ruta por defecto — redirige al primer módulo */}
      <Route index element={<Navigate to="/healthcheck" replace />} />
      
      {/* Módulo HealthCheck (referencia) */}
      <Route path="healthcheck" element={<HealthCheckPage />} />

      {/*
        Agregar rutas de nuevos módulos aquí:
        <Route path="<feature>" element={<FeatureListPage />} />
        <Route path="<feature>/nuevo" element={<FeatureFormPage />} />
        <Route path="<feature>/:id" element={<FeatureDetailPage />} />
        <Route path="<feature>/:id/editar" element={<FeatureFormPage />} />
      */}
      
      {/* Ruta 404 */}
      <Route path="*" element={<div>Página en Construcción</div>} />
    </Route>
    
    {/* Rutas públicas */}
    <Route path="/auth/callback" element={<AuthCallback />} />
    <Route path="/logout" element={<LoggedOut />} />
  </Routes>
</BrowserRouter>
```

### Navegación Dinámica

**Breadcrumbs**: Calculados automáticamente en `MainLayout` recorriendo `menuItems`

**Título de Página**: Actualizado vía `document.title` basado en ruta

**Ejemplo**:
- Ruta: `/clientes/123/editar`
- Breadcrumb: "Ventas > Clientes"
- Title: "Ventas > Clientes | Plantilla Visualización" (el nombre sale de `VITE_APP_NOMBRE` en `.env`)

### Navegación Programática

```tsx
import { useNavigate } from 'react-router-dom';

const navigate = useNavigate();

// Navegar a ruta
navigate('/clientes/123');

// Volver atrás
navigate(-1);

// Reemplazar en historial
navigate('/clientes', { replace: true });
```

### Acceso a Parámetros de Ruta

```tsx
import { useParams } from 'react-router-dom';

const { id } = useParams(); // /clientes/:id
```

---

## Servicios y APIs

Cada módulo tiene su servicio en `src/modules/<feature>/services/`, sobre `BaseRepository` (`src/core/repository/`), que arma la URL con
`VITE_API_BASE_URL` y agrega el token del usuario. Por debajo usa `src/shared/services/api.helper.ts`:

- `requestJson<T>(path, init)`: devuelve `data` cuando la respuesta `ApiResponse` trae `success: true` y lanza un `Error` con `message`
  cuando trae `false`, sea cual sea el status HTTP.
- Errores de red o backend caído: lanza un mensaje legible en lugar del HTML del proxy.
- `requestBoolean(path, init)`: igual, para `PUT` y `DELETE`, que devuelven un booleano en `data`.

Un endpoint que no es CRUD se agrega como método del repositorio, para conservar la URL y el token:

```typescript
class TableroRepository extends BaseRepository<never> {
    constructor() {
        super('Ventas');
    }

    async getTablero(filtros: FiltrosTablero): Promise<TableroResponse> {
        return requestJson<TableroResponse>(`${this.baseUrl}/tablero`, {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ filtros }),
        });
    }
}
```

---

## Configuración y Construcción

### Vite Configuration

**Archivo**: [vite.config.ts](vite.config.ts)

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: { port: 4200 },
  preview: { port: 4200 },
})
```

**Características**:
- Plugin React para JSX y Fast Refresh.
- Puerto **4200** garantizado tanto para dev como preview.
- **Proxy de Desarrollo**: Vite está pre-configurado para redirigir peticiones `/api/*` automáticamente al Backend local (`http://127.0.0.1:8001`). Esto permite trabajar sin configurar CORS manualmente en el servidor durante el desarrollo.

### TypeScript Configuration

**Archivos**:
- [tsconfig.json](tsconfig.json): Raíz, usa project references
- [tsconfig.app.json](tsconfig.app.json): Configuración de la app
- [tsconfig.node.json](tsconfig.node.json): Configuración para node (Vite)

**tsconfig.app.json** (extracto):
```json
{
  "compilerOptions": {
    "target": "ES2020",
    "useDefineForClassFields": true,
    "lib": ["ES2020", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### ESLint Configuration

**Archivo**: [eslint.config.js](eslint.config.js)

Configuración moderna de ESLint v9 con TypeScript y React.

### PostCSS & Tailwind

**Archivo**: [postcss.config.js](postcss.config.js)

```javascript
export default {
  plugins: {
    '@tailwindcss/postcss': {},
    autoprefixer: {},
  },
}
```

Tailwind v4 usa un nuevo sistema de configuración vía `@theme` en CSS.

### Scripts NPM

**Archivo**: [package.json](package.json)

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "lint": "eslint .",
    "preview": "vite preview"
  }
}
```

**Uso**:
```bash
npm run dev       # Inicia servidor de desarrollo en http://localhost:4200
npm run build     # Compila TypeScript y construye para producción
npm run lint      # Ejecuta linter
npm run preview   # Previsualiza build de producción
npm run test:e2e  # Ejecuta pruebas E2E con Playwright
```

### Build de Producción

1. **TypeScript compilation**: `tsc -b` compila y valida tipos
2. **Vite build**: Empaqueta y optimiza con Rollup
3. **Output**: Carpeta `dist/` lista para deploy

**Optimizaciones**:
- Code splitting automático
- Tree shaking
- Minificación
- Asset hashing para cache busting

---

## Guías de Desarrollo

### Agregar un Nuevo Módulo

**Pasos**:

1. **Crear la estructura de carpetas en `src/modules/<feature>/`**:
   ```
   src/modules/<feature>/
     ├── pages/
     │   ├── <Feature>ListPage.tsx    # Vista de listado
     │   ├── <Feature>DetailPage.tsx  # Vista de detalle
     │   └── <Feature>FormPage.tsx    # Formulario CRUD
     ├── services/
     │   └── <feature>.service.ts     # Servicio del módulo
     └── types/
         └── <feature>.types.ts       # Tipos TypeScript del módulo
   ```

2. **Crear tipos en `src/modules/<feature>/types/<feature>.types.ts`**:
   ```typescript
   export interface NuevoItem {
     id: string;
     // ... campos
   }
   ```

3. **Crear servicio extendiendo `BaseService` y `BaseRepository`** desde `src/core/`:
   ```typescript
   // src/modules/<feature>/services/<feature>.service.ts
   import { BaseRepository } from '@/core/repository/BaseRepository';
   import { BaseService } from '@/core/service/BaseService';
   import { NuevoItem } from '../types/<feature>.types';

   class NuevoModuloRepository extends BaseRepository<NuevoItem> {
     constructor() { super('nuevo-modulo'); }
   }
   class NuevoModuloService extends BaseService<NuevoItem> {
     constructor() { super(new NuevoModuloRepository()); }
   }
   export const nuevoModuloService = new NuevoModuloService();
   ```

4. **Registrar rutas en `App.tsx`**:
   ```tsx
   <Route path="nuevo-modulo" element={<NuevoModuloListPage />} />
   <Route path="nuevo-modulo/nuevo" element={<NuevoModuloFormPage />} />
   <Route path="nuevo-modulo/:id" element={<NuevoModuloDetailPage />} />
   <Route path="nuevo-modulo/:id/editar" element={<NuevoModuloFormPage />} />
   ```

4. **Agregar al menú en `src/components/Layout/menuItems.tsx`**:
   ```typescript
   export const menuItems: SidebarItem[] = [
     // ...
     {
       title: 'Nuevo Módulo',
       icon: <Icon name="category" size={20} />,
       children: [
         { 
           title: 'Lista', 
           icon: <Icon name="list" size={20} />, 
           path: '/nuevo-modulo' 
         },
       ],
     },
   ];
   ```

### Desarrollo de Módulos de Visualización BI

Los tableros/dashboards siguen un workflow de **3 fases** progresivas. **No saltarse fases** — cada una produce artefactos que consume la siguiente.

```
FASE MOCK  →  FASE DESA  →  FASE OPT (solo si latencia > 500ms)
```

| Fase | Objetivo | Regla clave en frontend |
|------|----------|-----------------------|
| **MOCK** | Validar UX con el negocio | Cálculos de KPIs en browser React; datos crudos (filas) desde Parquet |
| **DESA** | Conectar backend FastAPI + SQL Server | Hook `use[Modulo]` (`opt-frontend-dashboard-ligero`): pide y pinta; **cero cálculos** en browser |
| **OPT** | Sub-segundo con 1M+ filas | Sin cambios en el frontend: el backend responde lo mismo que en DESA |

**Regla de oro — nunca calcular en frontend en FASE DESA/OPT**:
```typescript
// ✅ Correcto en FASE DESA (datos ya computados por el backend)
const { data } = useVentas();
const cumplimiento = data?.totales.mes.cumplPct;

// ❌ Incorrecto en FASE DESA (no recalcular en browser)
const totalFaltantes = rows.reduce((sum, r) => sum + r.unidadesFaltantes, 0);
```

Para iniciar una visualización nueva: usar el agente **`@crear-dashboard-bi`** o el skill `viz-mock-frontend`.

### Usar Tokens de Diseño

**Colores**:
```tsx
// ✅ Correcto - usar tokens
<div className="bg-primary text-white">...</div>
<div className="bg-success-soft text-success-fore">Éxito</div>

// ❌ Incorrecto - colores arbitrarios
<div className="bg-blue-500 text-white">...</div>
```

**Tipografía**:
```tsx
// ✅ Correcto - usar elementos semánticos
<h2>Título de Sección</h2>
<p>Texto de párrafo</p>

// Utilidades cuando sea necesario
<span className="text-smaller">Texto pequeño</span>
```

### Agregar Nuevos Componentes Comunes

1. Crear en `/src/components/Common/`
2. Exportar desde el componente
3. Importar donde se necesite

**Ejemplo** - Botón reutilizable:

```tsx
// src/components/Common/Button.tsx
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'accent';
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

export const Button = ({ 
  variant = 'primary', 
  children, 
  onClick,
  className = ''
}: ButtonProps) => {
  const baseClasses = 'px-4 py-2 rounded-lg transition-colors';
  const variantClasses = {
    primary: 'bg-primary hover:bg-primary-deep text-white',
    secondary: 'bg-secondary hover:bg-secondary-deep text-white',
    accent: 'bg-accent hover:bg-accent-deep text-white',
  };
  
  return (
    <button 
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
      onClick={onClick}
    >
      {children}
    </button>
  );
};
```

**Uso**:
```tsx
import { Button } from '@/components/Common/Button';

<Button variant="primary" onClick={handleClick}>
  Guardar
</Button>
```

### Trabajar con Autenticación

**Obtener datos del usuario**:
```tsx
import { useAuth } from '../auth/useAuth';

const MyComponent = () => {
  const { authData } = useAuth();
  
  return (
    <div>
      <p>Usuario: {authData.username}</p>
      <p>Email: {authData.email}</p>
      <p>Roles: {authData.roles.join(', ')}</p>
    </div>
  );
};
```

**Verificar roles** con las funciones de `src/auth/roles.ts`, nunca comparando textos:
```tsx
const { authData } = useAuth();

{puedeVer(authData.roles, [ROLES.ADMIN]) && <button>Acción de Admin</button>}
```

Una pantalla restringida lleva `RequireRol` en su ruta de `App.tsx` y `roles` en su ítem de `menuItems.tsx`; el Sidebar oculta lo que
el rol no puede ver. HealthCheck es el ejemplo de la plantilla: solo para Administrador.

**Añadir token a requests**:
```tsx
const { authData } = useAuth();

const fetchData = async () => {
  const response = await fetch('/api/data', {
    headers: {
      'Authorization': `Bearer ${authData.accessToken}`,
    },
  });
  return response.json();
};
```

### Responsive Design

**Orden de breakpoints**: Mobile-first

```tsx
// Base (móvil) → md (tablet) → lg (desktop)
<div className="
  p-2           // móvil: padding 0.5rem
  md:p-4        // tablet+: padding 1rem
  lg:p-6        // desktop+: padding 1.5rem
  w-full        // móvil: ancho completo
  md:w-3/4      // tablet+: 75% ancho
  lg:w-1/2      // desktop+: 50% ancho
">
  ...
</div>
```

**Ocultar/mostrar en móvil**:
```tsx
// Visible solo en desktop
<div className="hidden md:block">Desktop only</div>

// Visible solo en móvil
<div className="md:hidden">Mobile only</div>
```

---

## Buenas Prácticas

### Código

#### TypeScript
- ✅ Definir interfaces para todos los tipos de datos
- ✅ Evitar `any`, usar `unknown` si es necesario
- ✅ Usar tipos de utilidad: `Partial<T>`, `Omit<T, K>`, `Pick<T, K>`
- ✅ Exportar tipos junto con componentes/servicios

#### Componentes
- ✅ Un componente por archivo
- ✅ Nombres en PascalCase: `ClienteForm.tsx`
- ✅ Props con interface: `interface ClienteFormProps { ... }`
- ✅ Componentes funcionales con hooks
- ✅ Evitar lógica compleja en JSX, extraer a funciones

#### Hooks
- ✅ Seguir reglas de hooks (solo en top-level, no en condicionales)
- ✅ Custom hooks para lógica reutilizable
- ✅ Cleanup en `useEffect` cuando sea necesario

#### Estado
- ✅ Preferir estado local sobre global cuando sea posible
- ✅ Usar Context para estado compartido (ej: auth)
- ✅ Considerar React Query/SWR para estado de servidor

### Estilos

- ✅ Usar tokens de diseño (colores, tipografía)
- ✅ Mobile-first approach
- ✅ Clases de Tailwind en lugar de CSS custom
- ✅ Evitar `!important`, estructurar clases correctamente
- ✅ Agrupar clases relacionadas:
  ```tsx
  <div className="
    // Layout
    flex flex-col items-center
    // Spacing
    p-4 gap-2
    // Visual
    bg-white rounded-lg shadow-md
    // Responsive
    md:flex-row md:p-6
  ">
  ```

### Accesibilidad

- ✅ Usar elementos HTML semánticos (`header`, `main`, `nav`, `button`)
- ✅ Añadir `aria-label` a iconos sin texto
- ✅ Asegurar contraste de colores (WCAG AA)
- ✅ Keyboard navigation funcional
- ✅ Skip links para navegación rápida

### Interactividad y Testing

- ✅ Agregar `data-testid` a **todos los elementos interactivos** (botones, inputs, links, tablas, modales):
  ```tsx
  <button data-testid="btn-guardar-producto" onClick={handleSave}>Guardar</button>
  <input data-testid="input-nombre-producto" value={nombre} onChange={handleChange} />
  <table data-testid="tabla-productos">...</table>
  ```
- ✅ Convención de nombre: `<tipo>-<contexto>-<elemento>` (ej: `btn-guardar-producto`, `modal-eliminar-cliente`)
- ❌ No usar IDs CSS ni clases de estilos como selectores en pruebas Playwright

### Performance

- ✅ Lazy loading de rutas/componentes:
  ```tsx
  const ClienteDetalle = lazy(() => import('./pages/Clientes/ClienteDetalle'));
  ```
- ✅ Memoización con `React.memo`, `useMemo`, `useCallback` cuando sea útil
- ✅ Optimización de imágenes (WebP, lazy loading)
- ✅ Code splitting por rutas

### Seguridad

- ❌ Nunca almacenar secretos en código frontend
- ❌ No exponer tokens en logs o errores
- ✅ Validar y sanitizar input de usuario
- ✅ HTTPS en producción
- ✅ Content Security Policy (CSP)
- ✅ Revisar dependencias regularmente (`npm audit`)

### Git

- ✅ Commits atómicos y descriptivos
- ✅ Mensajes de commit claros: `feat: agregar módulo de clientes`
- ✅ Branches por feature: `feature/modulo-clientes`
- ✅ Pull requests con descripción y screenshots de UI
- ✅ Code review antes de merge

### Testing

| Tipo | Herramienta | Comando | Estado |
|------|------------|---------|--------|
| E2E | Playwright | `npm run test:e2e` | ✅ Configurado |
| Unit | Vitest + React Testing Library | `npm test` (suite) · `npm run test:watch` (desarrollo) | ✅ Configurado (skill `test-unit-frontend-react`) |

**Ejecutar pruebas E2E**:
```bash
npm run test:e2e
npx playwright test --ui         # Modo visual (recomendado para debug)
npx playwright test --headed     # Con navegador visible
```

> Para crear nuevas pruebas E2E a partir de los `PAN` de `especificaciones/`, usar el skill `test-e2e-playwright` del agente IA.

---

## Apéndice

### Variables de Entorno

| Variable | Valor por Defecto | Descripción |
|:---------|:------------------|:------------|
| `VITE_AUTH_DISABLED` | sin valor (login activo) | Si es `true`, omite autenticación (solo local) |
| `VITE_AUTH_DISABLED_ROLES` | sin valor (todos los roles) | Roles del usuario simulado, separados por coma |
| `VITE_API_BASE_URL` | vacía (proxy de Vite) | URL base de la API backend |

### Configuración de IdentityServer (Desarrollo)

Para que la autenticación funcione localmente, el IdentityServer debe tener configurado:

**Client ID**: `ERPTQ.TEMPLATE`

**Redirect URIs**:
- `http://localhost:4200/auth/callback`
- `http://localhost:4201/auth/callback`
- `http://localhost:4202/auth/callback`
- `http://localhost:4173/auth/callback` (preview)

**Post Logout Redirect URIs**:
- `http://localhost:4200/logout`
- `http://localhost:4201/logout`
- `http://localhost:4202/logout`
- `http://localhost:4173/logout`

**Grant Types**: `authorization_code`

**PKCE**: Requerido

**Client Secrets**: No (SPA pública)

**Scopes permitidos**: `openid`, `profile`, `roles`, `ERP_TQ`

### Recursos Adicionales

**Documentación Oficial**:
- [React](https://react.dev)
- [TypeScript](https://www.typescriptlang.org)
- [Vite](https://vitejs.dev)
- [Tailwind CSS v4](https://tailwindcss.com)
- [React Router](https://reactrouter.com)
- [oidc-client-ts](https://github.com/authts/oidc-client-ts)

**Iconografía**:
- [Google Material Symbols](https://fonts.google.com/icons)

**Fuentes**:
- [Open Sans - Google Fonts](https://fonts.google.com/specimen/Open+Sans)

---

## Mejoras Futuras

### Autenticación
- [ ] Habilitar `automaticSilentRenew` para refrescar tokens sin interacción
- [ ] Configurar `silent_redirect_uri` para silent renew
- [ ] Mejorar manejo de errores en callback (mostrar UI amigable)
- [ ] UI de "Sesión expirada" con opción de relogin
- [ ] Confirmar scope `email` para garantizar claim de correo

### Funcionalidad
- [ ] Implementar búsqueda global
- [ ] Sistema de notificaciones en tiempo real (SignalR/WebSocket)
- [ ] Preferencias de usuario (tema, idioma)
- [ ] Exportación de datos (PDF, Excel)
- [ ] Filtros avanzados en tablas
- [ ] Paginación en listados

### UX/UI
- [ ] Tema oscuro
- [ ] Animaciones y transiciones mejoradas
- [ ] Skeleton loaders para estados de carga
- [ ] Toasts/Snackbars para feedback de acciones
- [ ] Mejoras de accesibilidad (ARIA roles, focus management)

### Performance
- [ ] Lazy loading de componentes y rutas
- [ ] Service Worker para PWA
- [ ] Caching estratégico con React Query/SWR

### Testing
- [x] Setup de Vitest para unit tests
- [x] React Testing Library para componentes
- [x] Playwright para E2E tests
- [ ] Cobertura de código ≥ 80 % (la mide el informe de pruebas, skill `informe-pruebas`)

### DevOps
- [ ] CI/CD pipeline (GitHub Actions/Azure DevOps)
- [ ] Despliegue automático a staging y producción
- [ ] Monitoreo de errores (Sentry)
- [ ] Analytics (Google Analytics/Mixpanel)

---

**Última actualización**: 2026-01-26

**Versión de la plantilla**: 0.0.0

**Contacto**: Equipo de Desarrollo ERPTQ
