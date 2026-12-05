# Plantilla Frontend Visualización

Este proyecto es la plantilla frontend para el sistema **Visualización**. Está construido con React, TypeScript, Vite y Tailwind CSS v4.

---

## 🚀 Configuración y Arranque Local

### Requisitos previos
- Node.js ≥ 18
- Backend (`<Proyecto>.API`) corriendo en `http://localhost:8001`

### Instalación

```bash
cd <Proyecto>.WEB
npm install
```

### Variables de entorno (`.env.development.local`)

Crea el archivo `.env.development.local` en la raíz de `<Proyecto>.WEB/` (ignorado por git). `npm run dev` lo lee y tiene prioridad
sobre los placeholders `#{...}#` que Azure DevOps reemplaza en `.env` durante el pipeline.

No uses `.env.local`: Vite lo carga en todos los modos, también en el de pruebas, y con `VITE_AUTH_DISABLED=true` ahí fallan las pruebas
de `src/auth/`.

```ini
# Desactiva el flujo OIDC — debe ser exactamente 'true' (comparación estricta)
VITE_AUTH_DISABLED=true

# Rol simulado con OIDC desactivado: nombres completos separados por coma; vacío = todos los roles.
# La API lleva la misma lista en BE_AUTH_DISABLED_ROLES.
VITE_AUTH_DISABLED_ROLES=

# URL del API — vacío = el proxy de Vite reenvía /api/* → http://127.0.0.1:8001
VITE_API_BASE_URL=
```

El puerto del proxy se cambia con `VITE_API_PORT` como variable de proceso (`VITE_API_PORT=8011 npm run dev`): `vite.config.ts` no lee
los archivos `.env`.

> **Nunca commitear** valores reales en `.env.development.local`. El archivo está en `.gitignore`.

### Arranque

```bash
npm run dev   # http://localhost:4200
```

El proxy de Vite (`vite.config.ts`) reenvía automáticamente `/api/*` → `http://127.0.0.1:8001`.  
El navegador siempre muestra `localhost:4200` — esto es normal y esperado, porque la petición
Vite → backend ocurre en el servidor de Node, no en el navegador (por eso tampoco hay CORS en local).

---

## 🌐 Despliegue (producción)

El proxy de Vite **solo existe en desarrollo**. En el build de producción desaparece, por lo
que el navegador llama directamente a la URL configurada en `VITE_API_BASE_URL`.

> ⚠️ **Crítico**: si `VITE_API_BASE_URL` queda vacío en producción, `api.helper.ts` construye
> rutas relativas (`/api/...`) que apuntan **al propio dominio del frontend** y devolverán el
> `index.html` en lugar de datos. Debe apuntar a la URL del backend.

- El **nombre de la variable debe coincidir** entre `.env` y el código: el código lee
  `import.meta.env.VITE_API_BASE_URL`, así que el placeholder en `.env` es `VITE_API_BASE_URL=#{VITE_API_BASE_URL}#`.
- El valor real se inyecta desde el **Variable Group** de Azure DevOps por ambiente. Ejemplo:
  ```
  VITE_API_BASE_URL = https://visualizador-<ambiente>-...-back.azurewebsites.net
  ```
  (sin `/api` al final ni barra final — el código añade `/api/`).
- El backend debe incluir el dominio del frontend en `BE_CORS_ORIGIN`, ya que en producción
  sí hay una petición cross-origin real.

---

## 🎨 Definiciones del Sistema de Diseño

### 1. Tipografía

La fuente oficial del sistema es **Open Sans**. Está configurada como la fuente sans-serif predeterminada en toda la aplicación.

- **Familia tipográfica**: `'Open Sans', 'Inter', system-ui, -apple-system, sans-serif`
- **Fuente**: Google Fonts (preconectada en `index.html`)

#### Jerarquía y tamaños
Seguimos una jerarquía tipográfica estricta definida en `src/index.css`:

| Elemento | Tamaño (rem) | Tamaño (px) | Peso | Altura de línea | Uso |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **H1** | `1.75rem` | 28px | Medio (500) | 1.2 | Títulos de página |
| **H2** | `1.5rem` | 24px | Negrita (700) | 1.3 | Encabezados de sección |
| **H3** | `1.25rem` | 20px | Negrita (700) | 1.4 | Títulos de tarjeta |
| **H4** | `1.15rem` | 18.4px | Negrita (700) | 1.5 | Subsecciones |
| **H5** | `1rem` | 16px | Negrita (700) | 1.5 | Encabezados pequeños |
| **H6** | `0.85rem` | 13.6px | Negrita (700) | 1.5 | Etiquetas / Leyendas |
| **Párrafo (p)** | `1rem` | 16px | Medio (500) | 1.6 | Texto de cuerpo |
| **Botón** | `0.9rem` | 14.4px | Medio (500) | - | Elementos interactivos |
| **Small** | `80%` | ~12.8px | Regular (400) | - | Metadatos / Pistas |

**Utilidades:**
- `.text-smaller`: `0.9rem` (14.4px)

---

### 2. Colores

El sistema utiliza una paleta de colores integral. Deben definirse en `src/index.css`.

#### Primarios
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `primary` | `#2559BF` | Color de marca principal |
| `primary-soft` | `#DAE2FF` | Fondos, baja prominencia |
| `primary-pale` | `#F5F7FF` | Fondos sutiles |
| `primary-fore` | `#0E2443` | Texto sobre fondos primarios claros |
| `primary-deep` | `#00388B` | Estados hover y activos |

#### Secundarios
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `secondary` | `#193A73` | Acciones secundarias |
| `secondary-soft` | `#D2E2F7` | - |
| `secondary-pale` | `#F2F6FD` | - |
| `secondary-fore` | `#081A3A` | - |
| `secondary-deep` | `#153160` | - |

#### Acento
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `accent` | `#147AA0` | Destacados, llamados a la acción |
| `accent-soft` | `#C6E7FE` | - |
| `accent-pale` | `#E2F3FE` | - |
| `accent-fore` | `#093246` | - |
| `accent-deep` | `#00658C` | - |

#### Grises
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `gray` | `#5C5E67` | Texto de cuerpo, bordes |
| `gray-soft` | `#EDEFF7` | Fondos |
| `gray-pale` | `#FAFAFD` | Filas alternas |
| `gray-fore` | `#3A3B42` | Texto principal |
| `gray-deep` | `#50525D` | Encabezados |

#### Neutros
| Token | Hex | Uso |
| :--- | :--- | :--- |
| `white` | `#FFFFFF` | Fondos de tarjetas |
| `black` | `#000000` | - |
| `lite` | `#C9CBD1` | Disabled states, placeholders |
| `default` | `#3A3B42` | Color de texto por defecto |

#### Categorías
| Token | Hex | Soft | Fore |
| :--- | :--- | :--- | :--- |
| `blue` | `#009FDA` | `#F2FAFD` | `#0E2443` |
| `purple` | `#6800A9` | `#F7F2FB` | `#2E004E` |
| `teal` | `#16AFB5` | `#F3FBFB` | `#001F26` |
| `lime` | `#A8B400` | `#FBFBF2` | `#112000` |
| `gold` | `#E4BE00` | `#FEFCF2` | `#363201` |
| `cobalt` | `#2559BF` | `#F4F6FC` | `#051F24` |
| `slate` | `#5C5E67` | `#F7F7F7` | `#3A3B42` |
| `berry` | `#A90061` | `#FBF2F7` | `#3B0030` |

#### Estados
| Token | Suave | Primer plano |
| :--- | :--- | :--- |
| `success` | `#EEFCE2` | `#002201` |
| `warning` | `#FFEBDB` | `#2E1500` |
| `error` | `#FFDAD7` | `#410004` |
| `info` | `#F4F2FE` | `#150362` |

---

### 3. Iconografía

Usamos **Google Material Symbols (Outlined)** para todos los íconos, asegurando consistencia visual y flexibilidad.

- **Biblioteca**: `Material Symbols Outlined` (cargada vía `index.html`)
- **Componente contenedor**: `<Icon />` ubicado en `src/components/Common/Icon.tsx`.
- **Estilo**: peso y relleno variables.
- **Íconos comunes**:
  - `menu`: menú hamburguesa para alternar la barra lateral.
  - `notifications`: campana de notificaciones.
  - `chevron_right`: disparadores de navegación/colapso.
  - `logout`, `settings`, `bar_chart`, `description`, `schema`, `cloud_upload`: íconos de módulos.

---

### 4. Layout y Comportamiento

La aplicación sigue una estrategia de diseño responsivo y mobile-first definida en `MainLayout.tsx`.

#### Barra lateral (Sidebar)
- **Responsividad**: 
  - **Escritorio (>768px)**: colapsable manualmente. Al colapsar, solo se ven los íconos.
  - **Móvil (<768px)**: se colapsa automáticamente. Al abrirse, aparece como overlay (drawer) con fondo.
- **Estado**: controlado por `MainLayout` usando `sidebarCollapsed`.
- **Branding**: muestra el logo y el nombre del producto (README raíz, «Renombrar la aplicación»).

#### Encabezado (Header)
- **Contenido dinámico**: muestra el título de la página o breadcrumbs (p. ej., "Organigrama > Vista") según la ruta actual.
- **Acciones de usuario**:
  - Menú hamburguesa: alterna la barra lateral.
  - Perfil: muestra iniciales del usuario y opción de logout.
  - Notificaciones: ícono con indicador que abre el panel deslizante.

#### Notificaciones (Slide-over)
- Panel derecho que se superpone al contenido para mostrar alertas y notificaciones del sistema.
- Gestionado por el estado `isNotificationOpen` en `MainLayout`.

---

### 5. Navegación y Enrutamiento

El sistema usa `react-router-dom` para la navegación.

- **Definición del menú**: centralizada en `src/components/Layout/Sidebar.tsx` dentro del arreglo `menuItems`.
- **Estados activos**: usa `NavLink` para aplicar estilos activos automáticamente (fondo Primary y texto en negrita) a la página actual.
- **Breadcrumbs (migas de pan)**: calculados automáticamente en `MainLayout` recorriendo la estructura `menuItems`, actualizando `document.title` y el encabezado del Header.

---

## Configuración técnica

### Stack
- Framework: React 19 + React Router 7
- Build: Vite 7
- Lenguaje: TypeScript 5.9 (strict)
- CSS: Tailwind v4
- Iconos: Material Symbols
- Autenticación: `oidc-client-ts` (Code + PKCE)
- Gráficas: ECharts (`echarts-for-react`)
- Notificaciones: `react-hot-toast`
- E2E: Playwright

### Estructura
```text
src/
├── assets/
├── auth/               # OIDC: AuthContext, RequireAuth, oidc.ts, roles.ts
├── components/
│   ├── Common/         # Icon, Input, Modal, Table, Pagination, SearchableSelect, ...
│   └── Layout/         # Header, Sidebar, MainLayout
├── core/
│   ├── repository/     # BaseRepository<T> — capa HTTP genérica (CRUD)
│   └── service/        # BaseService<T> — orquestación de lógica de negocio
├── modules/            # Módulos de negocio (ver patrón abajo)
│   ├── healthcheck/    # types/ services/ pages/
│   └── parquet_upload/ # types/ services/
├── pages/              # AccessDenied, AuthCallback, LoggedOut
├── shared/             # services/api.helper.ts, constants, hooks, types
├── App.tsx             # Definición de rutas
├── main.tsx            # Punto de entrada (monta AuthProvider)
└── index.css           # Tema Tailwind + tipografía
```

### Patrón de módulo (Clean Architecture)
Cada módulo de negocio bajo `src/modules/<modulo>/` se organiza en tres capas:

- **`types/`** — interfaces TypeScript que reflejan los schemas del backend.
- **`services/`** — repositorio que extiende `BaseRepository<T>` (`super('Endpoint')`)
  y añade métodos específicos. Las llamadas HTTP pasan por `requestJson()`/`requestBoolean()`
  de `shared/services/api.helper.ts`, que inyectan el `Bearer` token y normalizan errores.
- **`pages/`** — componentes React que consumen el servicio y gestionan los estados
  `idle | loading | success | error`. **Obligatorio** usar `data-testid` en todos los
  elementos interactivos (requerido por las pruebas E2E de Playwright).

`HealthCheckPage` es la guía canónica de referencia para crear nuevos módulos.

### Scripts
- `npm run dev`: servidor de desarrollo (http://localhost:4200)
- `npm run build`: chequeo de tipos (`tsc -b`) + build de producción
- `npm run preview`: vista previa del build de producción
- `npm run lint`: ESLint
- `npm run test:e2e`: pruebas end-to-end con Playwright

---

## Autenticación (OIDC + IdentityServer)

### Flujo
- Rutas protegidas se envuelven con `RequireAuth`:
  - Si no hay sesión, se inicia `signinRedirect` hacia IdentityServer.
  - En `AuthCallback`, se procesa el retorno y se navega a la URL solicitada.
- Página de post-logout: `/logout` (controla limpieza local y evita relogin automático).

### Variables de entorno
- Archivo `.env.development.local`:
  - `VITE_AUTH_DISABLED=false` para forzar autenticación en desarrollo.
  - Si `true`, se omite el login y se navega libremente (solo para desarrollo).

### Config cliente OIDC
- Archivo: `src/auth/oidc.ts`
  - `authority`: URL del IdentityServer
  - `client_id`: `ERPTQ.TEMPLATE`
  - `redirect_uri`: `http://localhost:<puerto>/auth/callback`
  - `post_logout_redirect_uri`: raíz del sitio (usamos redirección específica en `signout`)
  - `response_type`: `code` (PKCE)
  - `scope`: `openid profile roles ERP_TQ`
  - `automaticSilentRenew`: `false`
  - `revokeTokensOnSignout`: `true`
  - `userStore`: `sessionStorage` (no persistente entre cierres de pestaña)

### Rutas relevantes
- `/auth/callback`: procesa el login (`signinRedirectCallback`) y limpia el flag de logout.
- `/logout`: muestra “Sesión cerrada”, limpia claves OIDC y mantiene `loggedOut=true`.
- Rutas protegidas bajo `/` con `RequireAuth`.

### Datos de usuario globales
- Hook `useAuth()` en `src/auth/AuthContext.tsx` expone:
  - `authData`: `username`, `email`, `roles`, `claims`, `accessToken`, `idToken`
  - Uso típico en Header para mostrar nombre y correo

### Logout y limpieza
- Botón logout en Header llama `signoutRedirect` con `post_logout_redirect_uri = /logout`.
- En `/logout`:
  - Se eliminan cookies del dominio actual (best-effort).
  - Se remueven claves OIDC de `localStorage/sessionStorage`.
  - Se ejecuta `removeUser()` y `clearStaleState()` del `UserManager`.
  - Se fija `loggedOut=true` para bloquear auto-login hasta que el usuario pulse “Iniciar sesión”.
- Nota: `net::ERR_ABORTED` en `/connect/endsession` es normal (navegación cancela el request al redirigir).

### Requisitos en IdentityServer (desarrollo)
- Registrar `post_logout_redirect_uri` para:
  - `http://localhost:4200/logout`
  - `http://localhost:4201/logout`
  - `http://localhost:4202/logout`
  - `http://localhost:4173/logout` (preview)
- Client SPA con Code+PKCE y sin client secret.

---

## Buenas prácticas
- Usar tokens de diseño (`text-primary`, `bg-gray-soft`, etc.).
- Diseño responsive con prefijos `md:`, `lg:`.
- HTML semántico (`header`, `main`, `nav`, `h1`–`h6`).
- Iconos vía `<Icon />` para consistencia visual.
- Evitar almacenar secretos en el repo o en el cliente.

---

## Mejoras pendientes y perfeccionamiento
- Silent renew: evaluar habilitar `automaticSilentRenew` y `silent_redirect_uri` para refrescar sesión sin interacción.
- Scopes: confirmar si se requiere `email` y ajustar `scope` para garantizar el claim de correo en todos los entornos.
- Manejo de errores:
  - Pantallas de error en `/auth/callback` y flujo de login (errores de `code`/`error` en query).
  - UI de “Sesión expirada” y reintento.
- Seguridad:
  - Revisar uso de `sessionStorage` vs `localStorage` según necesidades de persistencia.
  - Evitar exposición de tokens en logs/errores del navegador.
- Accesibilidad:
  - Roles ARIA y foco manejado en slide-over y menú.
- Documentación:
  - Guía de despliegue (producción), variables por ambiente, y registro de URIs en IdentityServer.
