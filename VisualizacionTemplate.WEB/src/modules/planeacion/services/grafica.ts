import { format } from 'echarts';
import type { BarSeriesOption, EChartsOption, LineSeriesOption, ScatterSeriesOption, TooltipComponentFormatterCallbackParams } from 'echarts';
import {
    GRAFICA_EJE, GRAFICA_ESCENARIO, GRAFICA_FORECAST, GRAFICA_GUIA, GRAFICA_NORMALIZADA, GRAFICA_OBJ_ESCENARIO, GRAFICA_OBJ_FORECAST, GRAFICA_PPTO,
    GRAFICA_REAL, GRAFICA_TITULO,
    GRAFICA_SERIE_1, GRAFICA_SERIE_10, GRAFICA_SERIE_2, GRAFICA_SERIE_3, GRAFICA_SERIE_4, GRAFICA_SERIE_5, GRAFICA_SERIE_6, GRAFICA_SERIE_7,
    GRAFICA_SERIE_8, GRAFICA_SERIE_9, GRAFICA_TENDENCIA_CORTA, GRAFICA_TENDENCIA_LARGA, GRAFICA_TQ,
} from '../../../shared/constants/colors';
import type { FilaGrafica, Grafica, GrupoGrafica } from '../types/planeacion.types';

type Valor = number | null;
export type EstadoForecast = 'oculto' | 'visible' | 'saliendo';

const UN_DECIMAL = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const HASTA_UN_DECIMAL = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MILES = 1000;
const PORCENTAJE = 100;
export const TRANSICION = 1000;
const DIBUJO_DE_ROMBO = 200;
const ULTIMO_ROMBO = TRANSICION - DIBUJO_DE_ROMBO;
const DE_CIFRA: GrupoGrafica[] = ['real', 'ppto', 'escenario', 'forecast'];

const COLORES_COMPETIDOR = [
    GRAFICA_SERIE_1, GRAFICA_SERIE_2, GRAFICA_SERIE_3, GRAFICA_SERIE_4, GRAFICA_SERIE_5,
    GRAFICA_SERIE_6, GRAFICA_SERIE_7, GRAFICA_SERIE_8, GRAFICA_SERIE_9, GRAFICA_SERIE_10,
];

export const esCifra = (grupo: GrupoGrafica) => DE_CIFRA.includes(grupo);
const escala = (grupo: GrupoGrafica) => (esCifra(grupo) ? 1 / MILES : PORCENTAJE);

export function etiquetaMes(periodo: string): string {
    return `${MESES[Number(periodo.slice(5)) - 1]}-${periodo.slice(2, 4)}`;
}

export function mostrarCifra(valor: Valor, grupo: GrupoGrafica): string {
    return valor === null ? '' : UN_DECIMAL.format(valor * escala(grupo));
}

/** La cifra se escribe como se ve: con coma decimal; sin coma, el punto también es decimal. */
export function leerCifra(texto: string, grupo: GrupoGrafica): Valor {
    const limpio = texto.replace('%', '').trim();
    if (limpio === '') return null;
    const valor = Number(limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio);
    return Number.isFinite(valor) && valor >= 0 ? valor / escala(grupo) : Number.NaN;
}

export function indiceDeCompetidor(filas: FilaGrafica[], fila: FilaGrafica): number {
    return filas.filter((f) => f.grupo === 'competidor').indexOf(fila) % COLORES_COMPETIDOR.length;
}

export function unidad(pais: string): string {
    return pais === 'Colombia' ? 'COP M Mill' : 'USD Mill';
}

const enElEje = (anual: Valor[], mensual: Valor[]): Valor[] => [...anual, null, ...mensual];

export const animado = () => !globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function deIzquierdaADerecha(data: Valor[]) {
    const puntos = data.flatMap((v, i) => (v === null ? [] : [i]));
    return (i: number) => (Math.max(0, puntos.indexOf(i)) / Math.max(1, puntos.length - 1)) * ULTIMO_ROMBO;
}

export function opcionGrafica(g: Grafica, forecast: EstadoForecast = 'oculto', extras: (LineSeriesOption | ScatterSeriesOption)[] = []): EChartsOption {
    const datos = (f: FilaGrafica) => enElEje(f.anual, f.mensual);
    const cifras = { valueFormatter: (v: unknown) => (typeof v === 'number' ? UN_DECIMAL.format(v / MILES) : '') };
    const porcentajes = { valueFormatter: (v: unknown) => (typeof v === 'number' ? `${UN_DECIMAL.format(v * PORCENTAJE)} %` : '') };
    const enCurso = g.anos.indexOf(g.ano);

    const barra = (f: FilaGrafica, color: string): BarSeriesOption => ({
        type: 'bar', name: f.nombre, barGap: '0%', barCategoryGap: '40%', itemStyle: { color }, tooltip: cifras, data: datos(f),
    });
    const linea = (nombre: string, data: Valor[], color: string, extra: LineSeriesOption = {}): LineSeriesOption => ({
        type: 'line', name: nombre, yAxisIndex: 1, showSymbol: false, itemStyle: { color }, lineStyle: { color, width: 2 }, tooltip: porcentajes, data, ...extra,
    });
    const tendencia = (nombre: string, data: Valor[], color: string) =>
        linea(nombre, data, color, { yAxisIndex: 0, tooltip: cifras, lineStyle: { color, width: 2, type: [8, 3] } });
    const rombos = (f: FilaGrafica, color: string) =>
        linea(f.nombre, datos(f), color, { showSymbol: true, symbol: 'diamond', symbolSize: 9, lineStyle: { width: 0 }, z: 5 });

    const saliendo = forecast === 'saliendo';
    const barraForecast = (f: FilaGrafica): BarSeriesOption => ({
        ...barra(f, GRAFICA_FORECAST), stack: 'mercado', animation: animado(), animationDuration: TRANSICION,
        ...(saliendo && { data: datos(f).map((v) => v && 0), animationDurationUpdate: TRANSICION }),
    });
    // Dispersión y no línea: ECharts no anima el tamaño de los símbolos de una línea al actualizarla, y sin eso no hay salida.
    const rombosForecast = (f: FilaGrafica): ScatterSeriesOption => {
        const demora = deIzquierdaADerecha(datos(f));
        return {
            type: 'scatter', name: f.nombre, yAxisIndex: 1, symbol: 'diamond', symbolSize: saliendo ? 0 : 14, z: 4,
            itemStyle: { color: GRAFICA_OBJ_FORECAST, opacity: 1 }, tooltip: porcentajes, data: datos(f),
            animation: animado(), animationDuration: DIBUJO_DE_ROMBO, animationDelay: demora,
            ...(saliendo && { animationDurationUpdate: DIBUJO_DE_ROMBO, animationDelayUpdate: (i: number) => ULTIMO_ROMBO - demora(i) }),
        };
    };

    const serieDe = (f: FilaGrafica) => {
        switch (f.grupo) {
            case 'real': return {
                ...barra(f, GRAFICA_REAL), stack: 'mercado',
                data: datos(f).map((value, i) => (i === enCurso ? { value, itemStyle: { color: GRAFICA_ESCENARIO } } : value)),
            };
            case 'ppto': return barra(f, GRAFICA_PPTO);
            case 'escenario': return barra(f, GRAFICA_ESCENARIO);
            case 'normalizada': return linea(f.nombre, datos(f), GRAFICA_NORMALIZADA, { lineStyle: { color: GRAFICA_NORMALIZADA, width: 2, type: [8, 3] } });
            case 'tq': return linea(f.nombre, datos(f), GRAFICA_TQ);
            case 'competidor': return linea(f.nombre, datos(f), COLORES_COMPETIDOR[indiceDeCompetidor(g.filas, f)]);
            case 'obj_ppto': return rombos(f, GRAFICA_TQ);
            case 'obj_escenario': return rombos(f, GRAFICA_OBJ_ESCENARIO);
            // El real y el forecast nunca coinciden en una columna: apilados comparten espacio y las demás barras no se mueven.
            case 'forecast': return barraForecast(f);
            case 'obj_forecast': return rombosForecast(f);
            default: return null;
        }
    };

    const eje = {
        type: 'value' as const, min: 0, nameLocation: 'middle' as const, nameRotate: 90,
        nameTextStyle: { color: GRAFICA_TITULO, fontWeight: 'bold' as const, fontSize: 12 }, axisLine: { show: false }, axisTick: { show: false },
    };
    const etiqueta = { color: GRAFICA_EJE, fontWeight: 'bold' as const, fontSize: 11 };
    const series = [
        ...g.filas.map(serieDe).filter((s) => s !== null),
        tendencia('Tendencia de largo plazo', enElEje(g.tendencia_anual, g.tendencia_larga), GRAFICA_TENDENCIA_LARGA),
        tendencia('Tendencia de corto plazo', enElEje(g.anos.map(() => null), g.tendencia_corta), GRAFICA_TENDENCIA_CORTA),
        ...(forecast === 'oculto' ? [] : g.forecast.map(serieDe).filter((s) => s !== null)),
        ...extras,
    ];
    const recuadro = (params: TooltipComponentFormatterCallbackParams) => {
        const conCifra = [params].flat().filter((p) => typeof p.value === 'number');
        if (!conCifra.length) return '';
        const filas = conCifra.map((p) => `<div class="flex justify-between gap-5"><span>${p.marker as string}${format.encodeHTML(p.seriesName ?? '')}</span>`
            + `<b>${series[p.seriesIndex!].tooltip!.valueFormatter!(p.value as number, p.dataIndex)}</b></div>`);
        return `${conCifra[0].name}${filas.join('')}`;
    };
    return {
        animation: false,
        tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true, appendTo: 'body', className: 'grafica-recuadro', textStyle: { fontSize: 11 }, formatter: recuadro },
        grid: { left: '9.5%', right: '3.86%', top: 10, bottom: 1, show: true, borderColor: GRAFICA_REAL, borderWidth: 1 },
        xAxis: {
            type: 'category', data: [...g.anos.map((a) => `Año ${a}`), ' ', ...g.periodos.map(etiquetaMes)],
            axisLabel: { show: false }, axisTick: { show: false }, axisLine: { show: false },
        },
        yAxis: [
            {
                ...eje, name: 'MCDO', nameGap: 58, splitLine: { lineStyle: { color: GRAFICA_GUIA } },
                axisLabel: { ...etiqueta, formatter: (v: number) => UN_DECIMAL.format(v / MILES) },
            },
            {
                ...eje, name: 'SOM', nameGap: 32, splitLine: { show: false },
                axisLabel: { ...etiqueta, showMinLabel: false, formatter: (v: number) => HASTA_UN_DECIMAL.format(v * PORCENTAJE) },
            },
        ],
        series,
    };
}

const DIFERENCIA = 'Diferencia contra el forecast';
const ENTRADA: Partial<Record<string, { animationDelay: number; animationDuration: number }>> = {
    tendencia: { animationDelay: 200, animationDuration: 800 },
    plan: { animationDelay: 1000, animationDuration: 700 },
    forecast: { animationDelay: 1700, animationDuration: 700 },
    diferencia: { animationDelay: 2500, animationDuration: 500 },
};
export const DURACION_COMPARACION = 3000;
export type EtapaComparacion = 'espera' | 'entrando' | 'completa';

export function opcionComparada(g: Grafica, marca: string | null, diferencias: string[], etapa: EtapaComparacion): EChartsOption {
    const filas = g.filas.flatMap((f): FilaGrafica[] => {
        if (['real', 'escenario', 'obj_escenario'].includes(f.grupo)) return [f];
        if (marca ? f.grupo === 'tq' && f.nombre === marca : f.grupo === 'total_tq') return [{ ...f, grupo: 'tq' }];
        return [];
    });
    const plan = filas.find((f) => f.grupo === 'escenario')?.mensual ?? [];
    const forecast = g.forecast.find((f) => f.grupo === 'forecast')?.mensual ?? [];
    const primero = g.periodos.length - diferencias.length;
    const columna = g.anos.length + 1;
    const texto = (i: number) => diferencias[i - columna - primero] ?? '';
    const alturas = g.periodos.map((_, i) => (diferencias[i - primero] ? Math.max(plan[i] ?? 0, forecast[i] ?? 0) : null));
    const etiquetas: ScatterSeriesOption = {
        type: 'scatter', name: DIFERENCIA, symbolSize: 1, itemStyle: { color: 'transparent', opacity: 1 }, z: 6, data: enElEje(g.anos.map(() => null), alturas),
        tooltip: { valueFormatter: (_, i) => texto(i) },
        label: { show: true, position: 'top', rotate: 90, align: 'left', verticalAlign: 'middle', distance: 6, color: GRAFICA_TITULO, fontSize: 11, fontWeight: 'bold', textBorderColor: 'white', textBorderWidth: 3, formatter: ({ dataIndex }) => texto(dataIndex) },
    };
    const opcion = opcionGrafica({ ...g, filas }, 'visible', [etiquetas]);
    const pasoDe = (nombre: string) => {
        if (nombre === DIFERENCIA) return 'diferencia';
        if (nombre.startsWith('Tendencia')) return 'tendencia';
        if (g.forecast.some((f) => f.nombre === nombre)) return 'forecast';
        return filas.some((f) => f.nombre === nombre && f.grupo.endsWith('escenario')) ? 'plan' : '';
    };
    const series = (opcion.series as (BarSeriesOption | LineSeriesOption | ScatterSeriesOption)[]).map((s) => {
        const paso = ENTRADA[pasoDe(String(s.name))];
        if (!paso || etapa === 'completa') return { ...s, animation: false };
        if (etapa === 'entrando') return { ...s, animation: true, ...paso };
        // Transparentes, para que los ejes y el ancho de las barras no salten; con otro id, para que ECharts las dibuje de cero al entrar.
        return { ...s, id: `espera-${s.name}`, animation: false, itemStyle: { color: 'transparent' }, lineStyle: { opacity: 0 }, label: { show: false } };
    });
    const eje = { color: GRAFICA_EJE, fontSize: 10 };
    return {
        ...opcion, series: series as EChartsOption['series'],
        grid: { ...opcion.grid, left: 80, right: 60, top: 44, bottom: 52 },
        tooltip: { ...opcion.tooltip, show: etapa !== 'espera' },
        legend: { show: etapa !== 'espera', top: 0, itemWidth: 14, itemHeight: 8, textStyle: { fontSize: 11 }, data: series.map((s) => String(s.name)).filter((n) => n !== DIFERENCIA) },
        xAxis: { ...opcion.xAxis, axisLabel: { ...eje, show: true, interval: 0, rotate: 60 } } as EChartsOption['xAxis'],
    };
}
