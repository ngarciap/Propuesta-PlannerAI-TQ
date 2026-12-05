import { describe, expect, it } from 'vitest';
import type { EspecificacionGrafico } from '../types/planeacion.types';
import { escalonesCascada, opcionDesdeEspecificacion } from './chartOptions';

const SPEC: EspecificacionGrafico = {
    vista: 'inventario', titulo: 'Inventario', tipo: 'combinado', categorias: ['2027-01', '2027-02'], formato: 'unidades',
    fuente: 'Mercados TQ sintético · corte 2026-10',
    series: [
        { nombre: 'Inventario', valores: [230, 240], tipo: 'barra', eje: 'izquierdo' },
        { nombre: 'Días', valores: [57.5, 60], tipo: 'linea', eje: 'derecho' },
    ],
};

describe('chartOptions', () => {
    it('la cascada apila cada efecto sobre el acumulado anterior', () => {
        expect(escalonesCascada([100, 20, -50, 70])).toEqual([
            { base: 0, alto: 100, tipo: 'total' },
            { base: 100, alto: 20, tipo: 'sube' },
            { base: 70, alto: 50, tipo: 'baja' },
            { base: 0, alto: 70, tipo: 'total' },
        ]);
    });

    it('rn_35 pinta la especificación del agente sin código libre: barras, líneas y eje derecho', () => {
        const opcion = opcionDesdeEspecificacion(SPEC);
        const series = opcion.series as { type: string; yAxisIndex: number }[];

        expect(series.map((s) => [s.type, s.yAxisIndex])).toEqual([['bar', 0], ['line', 1]]);
        expect(opcion.yAxis).toHaveLength(2);
        expect((opcion.xAxis as { data: string[] }).data).toEqual(SPEC.categorias);
    });

    it('la cascada usa una serie base invisible', () => {
        const opcion = opcionDesdeEspecificacion({ ...SPEC, tipo: 'cascada', series: [{ ...SPEC.series[0], valores: [100, -10, 90] }] });
        const [base] = opcion.series as { itemStyle: { color: string } }[];

        expect(base.itemStyle.color).toBe('transparent');
    });
});
