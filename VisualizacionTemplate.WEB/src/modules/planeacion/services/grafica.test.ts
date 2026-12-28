import type { BarSeriesOption, LineSeriesOption } from 'echarts';
import { describe, expect, it } from 'vitest';
import { GRAFICA_ESCENARIO, GRAFICA_OBJ_ESCENARIO, GRAFICA_PPTO, GRAFICA_REAL, GRAFICA_TQ } from '../../../shared/constants/colors';
import { GRAFICA_DE_PRUEBA } from '../pages/datosDePrueba';
import { etiquetaMes, leerCifra, mostrarCifra, opcionGrafica } from './grafica';

const series = () => opcionGrafica(GRAFICA_DE_PRUEBA).series as (BarSeriesOption | LineSeriesOption)[];
const serie = (nombre: string) => series().find((s) => s.name === nombre)!;

describe('cifras de la gráfica', () => {
    it('muestra el mercado en miles con un decimal y la participación en puntos', () => {
        expect(mostrarCifra(45_123, 'escenario')).toBe('45,1');
        expect(mostrarCifra(1_234_500, 'real')).toBe('1.234,5');
        expect(mostrarCifra(0.073, 'tq')).toBe('7,3');
        expect(mostrarCifra(null, 'real')).toBe('');
    });

    it.each([['45,1', 45_100], ['45.1', 45_100], ['1.234,5', 1_234_500], ['60', 60_000]])('lee %s como %d', (texto, valor) => {
        expect(leerCifra(texto, 'escenario')).toBeCloseTo(valor);
    });

    it('lee la participación en puntos y rechaza lo que no es una cifra', () => {
        expect(leerCifra('25,5 %', 'obj_escenario')).toBeCloseTo(0.255);
        expect(leerCifra('', 'escenario')).toBeNull();
        expect(leerCifra('-5', 'escenario')).toBeNaN();
        expect(leerCifra('abc', 'escenario')).toBeNaN();
    });

    it('rotula los meses como el original', () => {
        expect(etiquetaMes('2027-12')).toBe('dic-27');
    });
});

describe('opcionGrafica', () => {
    it('CA-11-01 deja un espacio entre los años y los meses en todas las series', () => {
        for (const s of series()) {
            expect(s.data).toHaveLength(7 + 1 + 30);
            expect(s.data![7]).toBeNull();
        }
    });

    it('CA-11-06 usa los colores del original y la barra del año en curso toma el del escenario', () => {
        expect(serie('Mcdo').itemStyle).toEqual({ color: GRAFICA_REAL });
        expect(serie('Mcdo').data![5]).toEqual({ value: 45_000, itemStyle: { color: GRAFICA_ESCENARIO } });
        expect(serie('Mcdo Ppto 2026').itemStyle).toEqual({ color: GRAFICA_PPTO });
        expect(serie('Marca A').itemStyle).toEqual({ color: GRAFICA_TQ });
        expect(serie('Marca A (Obj IV Rev)')).toMatchObject({ symbol: 'diamond', itemStyle: { color: GRAFICA_OBJ_ESCENARIO }, lineStyle: { width: 0 } });
    });

    it('no dibuja el resto, el total TQ ni la evacuación, que solo van en la tabla', () => {
        const nombres = series().map((s) => s.name);

        expect(nombres).not.toEqual(expect.arrayContaining(['Resto de Competidores']));
        expect(nombres).not.toEqual(expect.arrayContaining(['Total TQ Corp']));
        expect(nombres).not.toEqual(expect.arrayContaining(['Evacuación Marca A (IV Rev)']));
        expect(nombres.slice(-2)).toEqual(['Tendencia de largo plazo', 'Tendencia de corto plazo']);
    });
});
