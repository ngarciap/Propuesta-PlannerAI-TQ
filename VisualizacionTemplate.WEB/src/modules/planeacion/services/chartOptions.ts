import type { EChartsOption, SeriesOption } from 'echarts';
import { CHART_PALETTE, GRAY, GRAY_SOFT, PRIMARY, RED, SUCCESS } from '../../../shared/constants/colors';
import type { EspecificacionGrafico } from '../types/planeacion.types';
import { formatearCifra } from './formato';

export interface Escalon {
    base: number;
    alto: number;
    tipo: 'total' | 'sube' | 'baja';
}

export function escalonesCascada(valores: (number | null)[]): Escalon[] {
    let acumulado = 0;
    return valores.map((v, i) => {
        const valor = v ?? 0;
        if (i === 0 || i === valores.length - 1) {
            acumulado = valor;
            return { base: 0, alto: valor, tipo: 'total' };
        }
        const antes = acumulado;
        acumulado += valor;
        return { base: Math.min(antes, acumulado), alto: Math.abs(valor), tipo: valor >= 0 ? 'sube' : 'baja' };
    });
}

function cascada(spec: EspecificacionGrafico): SeriesOption[] {
    const escalones = escalonesCascada(spec.series[0]?.valores ?? []);
    const color = { total: PRIMARY, sube: SUCCESS, baja: RED };
    return [
        { type: 'bar', stack: 'cascada', silent: true, itemStyle: { color: 'transparent' }, data: escalones.map((e) => e.base) },
        {
            type: 'bar', stack: 'cascada', name: spec.series[0]?.nombre,
            data: escalones.map((e) => ({ value: e.alto, itemStyle: { color: color[e.tipo] } })),
        },
    ];
}

export function opcionDesdeEspecificacion(spec: EspecificacionGrafico): EChartsOption {
    const formato = (v: number) => formatearCifra(v, spec.formato);
    const conDerecho = spec.series.some((s) => s.eje === 'derecho');
    const eje = { type: 'value' as const, axisLabel: { color: GRAY, formatter: formato }, splitLine: { lineStyle: { color: GRAY_SOFT } } };
    const series: SeriesOption[] = spec.tipo === 'cascada'
        ? cascada(spec)
        : spec.series.map((s) => ({
            name: s.nombre,
            type: spec.tipo === 'barras' || s.tipo === 'barra' ? 'bar' : 'line',
            data: s.valores,
            yAxisIndex: s.eje === 'derecho' ? 1 : 0,
            smooth: false,
            showSymbol: false,
        }));
    return {
        color: CHART_PALETTE,
        title: { text: spec.titulo, left: 8, top: 4, textStyle: { fontSize: 13, color: GRAY } },
        tooltip: spec.tipo === 'cascada'
            ? {
                trigger: 'item',
                formatter: (p) => {
                    const { dataIndex } = p as { dataIndex: number };
                    return `${spec.categorias[dataIndex]}: ${formato(spec.series[0]?.valores[dataIndex] ?? 0)}`;
                },
            }
            : { trigger: 'axis', valueFormatter: (v) => (typeof v === 'number' ? formato(v) : '—') },
        legend: spec.tipo === 'cascada' ? { show: false } : { type: 'scroll', bottom: 0 },
        grid: { left: 64, right: conDerecho ? 56 : 16, top: 40, bottom: 48 },
        xAxis: { type: 'category', data: spec.categorias, axisLabel: { color: GRAY } },
        yAxis: conDerecho ? [eje, { ...eje, axisLabel: { color: GRAY }, splitLine: { show: false } }] : eje,
        series,
    };
}
