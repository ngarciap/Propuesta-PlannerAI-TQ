---
name: viz-echarts
description: Skill para ARQ/Frontend que implementa visualizaciones ECharts en dashboards BI React con la paleta corporativa de la plantilla y opciones para bar, line, pie, barra horizontal, gauge con semáforo y heatmap de calendario. Usar cuando se va a construir cualquier gráfica o visualización en un módulo frontend del proyecto.
---

# Visualizaciones ECharts para Dashboards BI (ARQ/Frontend)

Este skill guía la implementación de gráficas y visualizaciones usando **ECharts 6 + echarts-for-react** dentro de la plantilla BI React. Cubre la paleta corporativa, los patrones de integración con FASE MOCK y FASE DESA, y las mejores prácticas de rendimiento.

> [!IMPORTANT]
> **Librería estándar:** ECharts es la única librería de gráficas de la plantilla. No usar D3, Chart.js, Recharts ni Nivo. Todos los módulos de visualización deben usar `ReactECharts` de `echarts-for-react`.

---

## 📦 Dependencias

Ya incluidas en `package.json` de la plantilla: `echarts` y `echarts-for-react`.

Importaciones:
```typescript
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
```

---

## 🎨 Paleta Corporativa — Tokens de Diseño

> [!IMPORTANT]
> **Fuente de verdad:** `src/shared/constants/colors.ts`, que replica los tokens `@theme --color-*` de `src/index.css` (`colors.test.ts` falla
> si se separan). En opciones de ECharts se importan sus constantes; nunca un valor hex ni los colores por defecto de ECharts.

El proyecto no define alias de import (`@/`): se importa con ruta relativa.

| Export | Uso |
|--------|-----|
| `CHART_PALETTE` | 12 colores en orden canónico para series múltiples |
| `SEMANTIC` | `{ primary, secondary, accent, success, warning, error, neutral, info }`; `success`/`warning`/`error` son el tono medio de estado, para rellenos de gráficas (semáforo) |
| `AREA_COLORS` | Fondos suaves `{ primarySoft, accentSoft, successSoft, … }` |
| `ALERT_COLORS` | Pares `{ bg, fg }` (`-soft` / `-fore`) para badges y texto, no para rellenos |
| Constantes individuales | `PRIMARY`, `GRAY`, `GRAY_SOFT`, `GRAY_FORE`, `TEAL`, `GOLD`, etc. |

En JSX no se usan estas constantes: se usan las clases de Tailwind de los mismos tokens (`text-primary`, `bg-success-soft`).

---

## 📐 Componente Base Reutilizable

`src/components/Common/Chart.tsx`. La altura llega como clase de Tailwind (`h-80` por defecto, `h-[420px]` si hace falta); el `style` de
`ReactECharts` es su forma de ocupar el contenedor.

```tsx
import { useState } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { GRAY_FORE, PRIMARY } from '../../shared/constants/colors';

interface ChartProps {
    option: EChartsOption;
    loading?: boolean;
    vacio?: boolean;
    className?: string;
    'data-testid'?: string;
}

export function Chart({ option, loading = false, vacio = false, className = 'h-80', 'data-testid': testId }: ChartProps) {
    const firma = JSON.stringify(option);
    const [dibujada, setDibujada] = useState<string | null>(null);
    const estado = loading || dibujada !== firma ? 'cargando' : vacio ? 'vacio' : 'listo';

    return (
        <div
            className={`w-full overflow-hidden rounded-xl border border-gray-soft bg-white shadow-sm ${className}`}
            data-testid={testId}
            data-estado={estado}
            aria-busy={estado === 'cargando'}
        >
            <ReactECharts
                option={option}
                style={{ height: '100%', width: '100%' }}
                showLoading={loading}
                loadingOption={{ text: 'Cargando…', color: PRIMARY, textColor: GRAY_FORE, maskColor: 'rgba(255,255,255,0.8)' }}
                onEvents={{ finished: () => setDibujada(firma) }}
                notMerge
                lazyUpdate
            />
        </div>
    );
}
```

- `notMerge` reemplaza la opción completa en cada cambio de filtro, sin series residuales.
- `lazyUpdate` agrupa los repintados.
- `finished` llega cuando ECharts terminó de dibujar la opción, incluidas las animaciones. Hasta entonces el contenedor dice
  `data-estado="cargando"`.
- La opción se compara por su contenido (`firma`), no por identidad: `echarts-for-react` no vuelve a dibujar una opción igual a la
  anterior, aunque sea otro objeto. Comparada por identidad, una página que se repinta por otra causa dejaría la gráfica en `cargando`.

### Contrato `data-estado`

Todo contenedor de un visual expone su estado, sin importar cómo se dibuja: ECharts, otra librería, SVG propio, una tabla o una tarjeta.
También un control que carga sus opciones del backend (el selector de escenarios de un cargue, un filtro con opciones remotas):
mientras llegan, `data-estado="cargando"`, para que las capturas y los videos no muestren el control vacío.

| Atributo | Valores |
|---|---|
| `data-estado` | `cargando` · `listo` · `vacio` · `error` |
| `aria-busy` | `true` mientras `data-estado="cargando"` |

- **Quién lo usa:** las pruebas E2E, las capturas del Centro de Ayuda y los videos esperan `listo` en vez de tiempos fijos.
- **ECharts:** `Chart.tsx` lo resuelve con `finished`.
- **Otra librería:** se marca `listo` en su evento o callback de "dibujado".
- **Tabla o tarjeta:** el estado sale del hook del tablero (`opt-frontend-dashboard-ligero`, paso 4).

---

## 📊 Opciones de Gráficas Estándar

`src/modules/[modulo]/utils/chartOptions.ts`. Cada función devuelve `EMPTY_OPTION` cuando no hay datos.

```typescript
import type { EChartsOption } from 'echarts';
import {
    CHART_PALETTE, GRAY, GRAY_FORE, GRAY_SOFT, PRIMARY, PRIMARY_DEEP, PRIMARY_FORE, PRIMARY_SOFT, SEMANTIC,
} from '../../../shared/constants/colors';

const ETIQUETA_EJE = { color: GRAY, fontSize: 11 };
const LINEA_EJE = { lineStyle: { color: GRAY_SOFT } };
const GUIAS = { lineStyle: { color: GRAY_SOFT, type: 'dashed' as const } };
const LEYENDA = { bottom: 8, type: 'scroll' as const, textStyle: { color: GRAY_FORE, fontSize: 12 } };

export const EMPTY_OPTION: EChartsOption = {
    title: { text: 'Sin datos disponibles', left: 'center', top: 'middle', textStyle: { color: GRAY, fontSize: 14, fontWeight: 'normal' } },
};

export const TOOLTIP_STYLE: EChartsOption['tooltip'] = {
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderColor: PRIMARY_SOFT,
    borderWidth: 1,
    textStyle: { color: GRAY_FORE, fontSize: 12 },
    extraCssText: 'box-shadow: 0 4px 12px rgba(0,0,0,0.12); border-radius: 8px;',
};

export function barOption(categorias: string[], series: { nombre: string; valores: number[] }[], yLabel = ''): EChartsOption {
    if (categorias.length === 0) return EMPTY_OPTION;
    return {
        color: CHART_PALETTE,
        tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', axisPointer: { type: 'shadow' } },
        legend: LEYENDA,
        grid: { top: 16, right: 16, bottom: 48, left: 56, containLabel: true },
        xAxis: {
            type: 'category',
            data: categorias,
            axisLabel: { ...ETIQUETA_EJE, interval: 0, rotate: categorias.length > 8 ? 30 : 0 },
            axisLine: LINEA_EJE,
        },
        yAxis: { type: 'value', name: yLabel, nameTextStyle: ETIQUETA_EJE, axisLabel: ETIQUETA_EJE, splitLine: GUIAS },
        series: series.map(s => ({
            name: s.nombre,
            type: 'bar',
            data: s.valores,
            barMaxWidth: 48,
            itemStyle: { borderRadius: [4, 4, 0, 0] },
            emphasis: { itemStyle: { opacity: 0.85 } },
        })),
    };
}

export function lineOption(categorias: string[], series: { nombre: string; valores: number[] }[], smooth = true): EChartsOption {
    if (categorias.length === 0) return EMPTY_OPTION;
    return {
        color: CHART_PALETTE,
        tooltip: { ...TOOLTIP_STYLE, trigger: 'axis' },
        legend: LEYENDA,
        grid: { top: 16, right: 16, bottom: 48, left: 56, containLabel: true },
        xAxis: { type: 'category', data: categorias, boundaryGap: false, axisLabel: ETIQUETA_EJE, axisLine: LINEA_EJE },
        yAxis: { type: 'value', axisLabel: ETIQUETA_EJE, splitLine: GUIAS },
        series: series.map(s => ({
            name: s.nombre,
            type: 'line',
            smooth,
            data: s.valores,
            symbolSize: 6,
            lineStyle: { width: 2 },
            areaStyle: { opacity: 0.08 },
        })),
    };
}

export function pieOption(datos: { name: string; value: number }[], titulo = '', donut = true): EChartsOption {
    if (datos.length === 0) return EMPTY_OPTION;
    return {
        color: CHART_PALETTE,
        tooltip: { ...TOOLTIP_STYLE, trigger: 'item', formatter: '{b}: {c} ({d}%)' },
        legend: LEYENDA,
        series: [{
            name: titulo,
            type: 'pie',
            radius: donut ? ['40%', '70%'] : '65%',
            center: ['50%', '45%'],
            data: datos,
            itemStyle: { borderRadius: 4, borderWidth: 2, borderColor: 'white' },
            label: { show: false },
            labelLine: { show: false },
            emphasis: { itemStyle: { shadowBlur: 10, shadowColor: 'rgba(0,0,0,0.2)' } },
        }],
    };
}

export function barHorizontalOption(categorias: string[], valores: number[], color = PRIMARY): EChartsOption {
    if (categorias.length === 0) return EMPTY_OPTION;
    return {
        tooltip: { ...TOOLTIP_STYLE, trigger: 'axis', axisPointer: { type: 'shadow' } },
        grid: { top: 8, right: 24, bottom: 8, left: 8, containLabel: true },
        xAxis: { type: 'value', axisLabel: ETIQUETA_EJE, splitLine: GUIAS },
        yAxis: {
            type: 'category',
            data: categorias,
            inverse: true,
            axisLabel: { color: GRAY_FORE, fontSize: 12 },
            axisLine: { show: false },
            axisTick: { show: false },
        },
        series: [{
            type: 'bar',
            data: valores,
            barMaxWidth: 32,
            itemStyle: { borderRadius: [0, 4, 4, 0], color },
            label: { show: true, position: 'right', color: GRAY, fontSize: 11 },
        }],
    };
}

export function gaugeOption(valor: number, umbrales = { rojo: 80, amarillo: 95 }, max = 120, unidad = '%'): EChartsOption {
    return {
        series: [{
            type: 'gauge',
            radius: '85%',
            startAngle: 200,
            endAngle: -20,
            min: 0,
            max,
            pointer: { length: '60%', width: 4, itemStyle: { color: PRIMARY_FORE } },
            axisLine: {
                lineStyle: {
                    width: 16,
                    color: [[umbrales.rojo / max, SEMANTIC.error], [umbrales.amarillo / max, SEMANTIC.warning], [1, SEMANTIC.success]],
                },
            },
            axisTick: { show: false },
            splitLine: { show: false },
            axisLabel: { show: false },
            detail: { valueAnimation: true, fontSize: 32, fontWeight: 'bold', color: PRIMARY_FORE, formatter: `{value}${unidad}`, offsetCenter: [0, '40%'] },
            data: [{ value: valor }],
        }],
    };
}

export function heatmapCalendarOption(datos: [string, number][], anio: number): EChartsOption {
    if (datos.length === 0) return EMPTY_OPTION;
    return {
        tooltip: {
            ...TOOLTIP_STYLE,
            formatter: (p: unknown) => {
                const { data } = p as { data: [string, number] };
                return `${data[0]}: ${data[1]}`;
            },
        },
        visualMap: { min: 0, max: Math.max(...datos.map(d => d[1])), show: false, inRange: { color: [PRIMARY_SOFT, PRIMARY, PRIMARY_DEEP] } },
        calendar: {
            left: 'center',
            top: 'middle',
            cellSize: ['auto', 16],
            range: anio,
            itemStyle: { borderWidth: 2, borderColor: 'white' },
            yearLabel: { show: false },
            dayLabel: { color: GRAY, fontSize: 10 },
            monthLabel: { color: GRAY, fontSize: 11 },
        },
        series: [{ type: 'heatmap', coordinateSystem: 'calendar', data: datos }],
    };
}
```

- **Gauge:** los umbrales son los del semáforo del contrato (por defecto 80 y 95 % de cumplimiento) y la escala llega a 120 % para que un
  sobrecumplimiento se vea.
- **Blanco** se escribe `'white'` y las transparencias con `rgba(...)`: no son colores de marca.

---

## 🔗 Uso en la página del tablero

La página que combina el hook, los estados de carga, los filtros y las gráficas está en `opt-frontend-dashboard-ligero`, paso 4. Cada
`<Chart>` lleva su `data-testid` y recibe la opción ya armada desde los datos del contrato.

---

## 🔀 De dónde salen los datos

En todas las fases la gráfica recibe `TableroResponse` del hook `use[Modulo]` (`opt-frontend-dashboard-ligero`) y arma su opción
directo sobre `data`: `barOption(...)`, que solo cambia con cada respuesta. En el MOCK, quien calcula sobre las filas crudas es el
servicio del módulo, una vez por cambio de filtros; la gráfica no lo sabe y no cambia al pasar a DESA.

---

## ♿ `data-testid`

Todo `<Chart>` lleva `data-testid` con el formato `[modulo]-chart-[tipo]`:

```tsx
<Chart data-testid="ventas-chart-lineas" option={barOption(categorias, series)} />
```

ECharts dibuja en un canvas: las pruebas E2E verifican que el contenedor llegue a `listo`, no el contenido de la gráfica:

```ts
await expect(page.getByTestId('ventas-chart-lineas')).toHaveAttribute('data-estado', 'listo');
```

---

## ✅ Checklist antes de PR

- [ ] Todos los colores de series usan `CHART_PALETTE` o `SEMANTIC` de `src/shared/constants/colors.ts`
- [ ] Ningún valor hex en opciones ni componentes: constantes de `colors.ts` en ECharts, clases de tokens en JSX
- [ ] Cada `<Chart>` tiene `data-testid`
- [ ] Cada visual expone `data-estado` y `aria-busy`; los que no usan `Chart.tsx` también
- [ ] En el Branch A, las opciones calculadas sobre filas van en `useMemo`
- [ ] `notMerge` y `lazyUpdate` activos en el componente `<Chart>` base
- [ ] Semáforos con `SEMANTIC.success/warning/error`, no con los tonos `-fore`
- [ ] Estado vacío retorna `EMPTY_OPTION` (no gráfica vacía sin mensaje)
- [ ] No se importa ECharts en archivos de tipos (`.types.ts`), solo en `chartOptions.ts` y `Chart.tsx`
