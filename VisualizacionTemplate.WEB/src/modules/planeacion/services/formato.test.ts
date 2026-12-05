import { describe, expect, it } from 'vitest';
import { formatear, interpretar } from './formato';

describe('formato', () => {
    it('muestra cada variable en el formato del Planner', () => {
        expect(formatear(0.175, 'participacion')).toBe('17,5 %');
        expect(formatear(1.05, 'cobertura')).toBe('1,05');
        expect(formatear(57.5, 'dias_inventario')).toBe('57,5');
        expect(formatear(12345, 'evacuacion')).toBe('12.345');
        expect(formatear(null, 'mercado')).toBe('—');
    });

    it('interpreta lo que escribe el Planner', () => {
        expect(interpretar('18', 'participacion')).toBeCloseTo(0.18);
        expect(interpretar('12,5 %', 'participacion')).toBeCloseTo(0.125);
        expect(interpretar('1,10', 'cobertura')).toBeCloseTo(1.1);
        expect(interpretar('60.000', 'evacuacion')).toBe(60000);
        expect(interpretar('', 'mercado')).toBeNull();
    });

    it('rechaza texto que no es cifra o es negativo', () => {
        expect(interpretar('abc', 'mercado')).toBeNaN();
        expect(interpretar('-5', 'mercado')).toBeNaN();
    });
});
