# Branch B — Prototipo con `mockData.ts`

> Workflow del prototipo de Branch B (Steps 1-7), para mostrar una disposición antes de tener el generador sintético. No lleva
> pruebas ni pasa a `viz-revision-calculos`: antes de validar cálculos, el servicio pasa a filas crudas de `scripts/datos_demo.py`
> ([SKILL.md](SKILL.md)). Los tipos, el hook, los componentes y la página de este workflow se conservan.

---

## 📥 Entrada

El ARQ debe proporcionar:

1. **Modelo ER**: Entidades, atributos y relaciones definidas en el modelo analítico
2. **Descripción del negocio**: Contexto del indicador (ej: "Informe de cierre mensual de ventas farmacéuticas por Línea → Terapia → Marca")
3. **Listado de visualizaciones requeridas**: Tablas, KPIs, gráficos, semáforos, filtros
4. **Reglas de formato**: Monedas, porcentajes, umbrales de semáforo, niveles de jerarquía
5. **Módulo destino** *(opcional)*: Path donde se creará el módulo, ej: `src/modules/mi-modulo/`

---

## 📤 Salida

Se generará la siguiente estructura de archivos:

```
src/modules/[nombre-modulo]/
  types/
    [modulo].types.ts          ← Tipos TS completos (= contrato futuro del backend)
  data/
    mockData.ts                ← Datos MOCK realistas generados por IA
  services/
    [Modulo]Service.ts         ← Repositorio con toggle MOCK/API (USE_MOCK flag)
  hooks/
    use[Modulo].ts             ← Hook de datos con filtros y refetch
  components/
    Filtros[Modulo].tsx        ← Panel de filtros dinámicos
    Tabla[Modulo].tsx          ← Tabla principal (jerárquica o plana)
    [KpiCard].tsx              ← Tarjetas de indicadores (si aplica)
  pages/
    [Modulo]Page.tsx           ← Página principal que orquesta todo
```

---

## 🔄 Workflow

### Step 1: Diseñar los Tipos TypeScript

**1.1. Mapear el ER a interfaces TypeScript**

Para cada entidad del ER, crear una interfaz. Las interfaces deben reflejar la **forma de la respuesta de la API futura**, no la estructura de la base de datos.

Reglas de diseño de tipos:
- Los niveles jerárquicos se anidan (ej: `LineaRow` contiene `TerapiaRow[]`, que contiene `MarcaRow[]`)
- Las métricas calculadas (%, acumulados) van como campos en el tipo, no se calculan en el componente
- Los indicadores secundarios con histórico usan el patrón `{ meses: EntradaHistorico[], promedio: number }`
- Todo campo numérico empieza en `0`, nunca `null | undefined` (simplifica el renderizado)

```typescript
export interface EntradaHistorico {
    label: string;   // 'Nov 24'
    valor: number;
}

export interface MetricasMes {
    real: number;
    presupuesto: number;
    cumplPct: number;       // % calculado: real / presupuesto
    crecimientoPct: number; // % vs mismo mes año anterior
}

export interface MarcaRow {
    id: string;
    nombre: string;
    mes: MetricasMes;
    historico: EntradaHistorico[];
}

export interface LineaRow {
    id: string;
    nombre: string;
    marcas: MarcaRow[];
    mes: MetricasMes;
}

export interface FiltrosTablero {
    canal: string[];
    linea: string[];
    marca: string[];
}

export interface OpcionesFiltro {
    canales: string[];
    lineas: string[];
    marcas: string[];
}

export interface TableroResponse {
    lineas: LineaRow[];
    totales: { mes: MetricasMes };
    fechaCierre: number;    // YYYYMM
    opcionesFiltro: OpcionesFiltro;
}
```

**1.2. Checklist de tipos**

- [ ] Toda jerarquía de datos está representada como arrays anidados
- [ ] Todos los campos numéricos tienen valor `0` como default (no `null`)
- [ ] Los filtros tienen su propio tipo `FiltrosTablero` y `OpcionesFiltro`
- [ ] El tipo de respuesta raíz (`TableroResponse`) agrupa todo lo que retorna la API
- [ ] Hay un tipo para el estado de expansión si la tabla es jerárquica (`ExpansionState`)

---

### Step 2: Generar Datos MOCK Realistas

**2.1. Principio de generación**

Los datos MOCK deben ser **verosímiles en el contexto del negocio**. No usar `"string1"`, `123`, `"test"`. En cambio:
- Nombres de marcas/productos reales del sector
- Valores numéricos en rangos realistas del negocio
- Distribuciones con variación (no todos los valores iguales)
- Fechas coherentes con el período reportado

**2.2. Estructura del archivo mockData.ts**

```typescript
// src/modules/[modulo]/data/mockData.ts
import type { TableroResponse } from '../types/[modulo].types';

export const MOCK_TABLERO: TableroResponse = {
    fechaCierre: 202502,
    totales: {
        mes: { real: 45_820_000, presupuesto: 48_000_000, cumplPct: 95.5, crecimientoPct: 3.2 }
    },
    opcionesFiltro: {
        canales: ['COMERCIAL', 'INSTITUCIONAL', 'DROGUERÍA'],
        lineas: ['CARDIOVASCULAR', 'SISTEMA NERVIOSO', 'RESPIRATORIO'],
        marcas: ['Marca A', 'Marca B', 'Marca C', 'Marca D']
    },
    lineas: [
        {
            id: 'cardiovascular',
            nombre: 'CARDIOVASCULAR',
            mes: { real: 18_200_000, presupuesto: 19_000_000, cumplPct: 95.8, crecimientoPct: 4.1 },
            marcas: [
                {
                    id: 'marca-a',
                    nombre: 'Marca A',
                    mes: { real: 10_500_000, presupuesto: 11_000_000, cumplPct: 95.5, crecimientoPct: 3.8 },
                    historico: [
                        { label: 'Nov 24', valor: 9_800_000 },
                        { label: 'Dic 24', valor: 10_200_000 },
                        { label: 'Ene 25', valor: 10_300_000 },
                        { label: 'Feb 25', valor: 10_500_000 },
                    ]
                },
                // ... más marcas
            ]
        },
        // ... más líneas
    ]
};
```

**2.3. Reglas de verosimilitud**

| Tipo de dato | Regla |
|-------------|-------|
| Porcentajes de cumplimiento | Entre 70% y 115% (rango real de negocio) |
| Crecimientos | Entre -15% y +25% |
| Históricos | Tendencia coherente (no saltos bruscos sin razón) |
| Nombres | Del sector real (farmacéutico, comercial, etc.) |
| Fechas | Coherentes con el `fechaCierre` declarado |

---

### Step 3: Implementar el Servicio con Toggle MOCK/API

**3.1. Patrón de servicio dual**

Este es el patrón central del skill. El repositorio extiende `BaseRepository` (URL base y token del proyecto) y un flag `USE_MOCK` cambia de datos locales a la API real modificando **una sola línea**. El endpoint real es el `POST /api/[Modulo]/tablero` que implementa `viz-backend-query`.

```typescript
// src/modules/[modulo]/services/[Modulo]Service.ts
import { BaseRepository } from '../../../core/repository/BaseRepository';
import { requestJson } from '../../../shared/services/api.helper';
import type { TableroResponse, FiltrosTablero } from '../types/[modulo].types';
import { MOCK_TABLERO } from '../data/mockData';

const USE_MOCK = true;
const LATENCIA_MOCK_MS = 400;

class [Modulo]Repository extends BaseRepository<never> {
    constructor() {
        super('[Modulo]');
    }

    async getTablero(filtros: Partial<FiltrosTablero> = {}): Promise<TableroResponse> {
        if (USE_MOCK) {
            await new Promise(r => setTimeout(r, LATENCIA_MOCK_MS));
            return MOCK_TABLERO;
        }
        return requestJson<TableroResponse>(`${this.baseUrl}/tablero`, {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ filtros }),
        });
    }
}

export const [modulo]Service = new [Modulo]Repository();
```

> [!WARNING]
> **Nunca** importar `MOCK_TABLERO` directamente en los componentes. Todo acceso a datos pasa por el servicio. Esto garantiza que el cambio MOCK → real no requiera tocar los componentes.

---

### Step 4: Implementar el Hook de Datos

El hook `use[Modulo]` se escribe desde el MOCK con el patrón de [opt-frontend-dashboard-ligero](../opt-frontend-dashboard-ligero/SKILL.md),
paso 1: agrupa los cambios de filtro, descarta respuestas superadas y separa la carga inicial de la actualización. Llama a
`[modulo]Service.getTablero(filtros)`, así que no cambia cuando `USE_MOCK` pasa a `false`.

---

### Step 5: Implementar los Componentes Visuales

**5.1. Filtros**

Un `FiltroMultiple` por dimensión de `OpcionesFiltro` (`opt-frontend-dashboard-ligero`, paso 3). Cada cambio llama a `setFiltros` del hook;
no hay botón "Aplicar": el hook espera a que el usuario termine de elegir.

**5.2. Tabla Jerárquica**

Patrones obligatorios:
- Filas expandibles con estado `ExpansionState` local al componente
- Formato de números con `Intl.NumberFormat` (nunca `.toFixed()` directo)
- Celdas de porcentaje con color semáforo (verde/amarillo/rojo según threshold)
- Fila de totales fijada al tope o fondo de la tabla
- Estados de carga con `CargaInicial` y `Actualizando` (`opt-frontend-dashboard-ligero`, paso 2)

```tsx
const formatCOP = (v: number) =>
    new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v);

const formatPct = (v: number) =>
    new Intl.NumberFormat('es-CO', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v / 100);

const colorCumpl = (pct: number) =>
    pct >= 95 ? 'text-success-fore bg-success-soft' :
    pct >= 80 ? 'text-warning-fore bg-warning-soft' :
                'text-error-fore bg-error-soft';
```

**5.3. KPI Cards** *(si aplica)*

Mostrar el total de la métrica principal con:
- Valor actual + vs presupuesto
- Tendencia (flecha ↑↓ con color)
- Período del cierre

---

### Step 6: Ensamblar la Página Principal

La página sigue `opt-frontend-dashboard-ligero`, paso 4: estados de carga, filtros y gráficas sobre `data`, con la tabla jerárquica del
paso 5.2 y las tarjetas KPI del 5.3.

---

### Step 7: Validar el MOCK

- [ ] La tabla renderiza sin errores de consola
- [ ] Los filtros aplican y refetch retorna datos (aunque en MOCK sean los mismos)
- [ ] Los formatos de número son correctos (moneda, %, enteros)
- [ ] Los semáforos aparecen con los colores correctos para los umbrales definidos
- [ ] La jerarquía se expande y colapsa correctamente
- [ ] En móvil el layout no se rompe (responsive básico)
- [ ] El estado de carga se ve (delay de 400ms del MOCK lo hace visible)
- [ ] Los totales son matemáticamente correctos vs las filas MOCK

---

## 📚 Referencias

- **Repositorio con métodos propios sobre `BaseRepository`**: `src/modules/parquet_upload/services/ParquetUploadService.ts`
- **Sistema de diseño (colores, tokens)**: `src/index.css` y la sección "Sistema de Diseño" de `<Proyecto>.WEB/Documentacion.md`
- **Siguiente skill**: `viz-revision-calculos`

## ⚠️ Notas Importantes

1. **El servicio es la única frontera MOCK/real**: Nunca importar datos MOCK directamente en componentes o hooks. El día que se conecte el backend, solo cambia `USE_MOCK = false`.
2. **Los tipos TS son el contrato del backend**: Los tipos definidos aquí son los que el backend DEBE respetar. No cambiarlos para acomodar el backend — cambiar el backend para acomodar los tipos.
3. **Los datos MOCK deben ser verosímiles**: Valores de `0`, `1`, `2` o `"test"` hacen imposible validar la UX real. Usar rangos del negocio.
4. **Calcular en el MOCK lo que calculará el backend**: Si el backend devolverá `cumplPct` pre-calculado, el MOCK también debe tenerlo pre-calculado. No calcular en el componente lo que debería venir del servidor.
5. **No conectar al backend hasta completar `viz-revision-calculos`**: Primero validar todos los cálculos y ajustar el ER si es necesario.
