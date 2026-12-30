import type { BarSeriesOption, LineSeriesOption, ScatterSeriesOption } from 'echarts';
import { describe, expect, it, vi } from 'vitest';
import { GRAFICA_ESCENARIO, GRAFICA_FORECAST, GRAFICA_OBJ_ESCENARIO, GRAFICA_OBJ_FORECAST, GRAFICA_PPTO, GRAFICA_REAL, GRAFICA_TQ } from '../../../shared/constants/colors';
import { GRAFICA_DE_PRUEBA } from '../pages/datosDePrueba';
import { etiquetaMes, leerCifra, mostrarCifra, opcionComparada, opcionGrafica, type EtapaComparacion } from './grafica';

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

    it('no dibuja el resto ni el total TQ, que solo van en la tabla', () => {
        const nombres = series().map((s) => s.name);

        expect(nombres).not.toEqual(expect.arrayContaining(['Resto de Competidores']));
        expect(nombres).not.toEqual(expect.arrayContaining(['Total TQ Corp']));
        expect(nombres.slice(-2)).toEqual(['Tendencia de largo plazo', 'Tendencia de corto plazo']);
    });

    it('CA-11-19 el forecast solo se agrega al pedirlo, en naranja y en el espacio de la barra real', () => {
        const con = opcionGrafica(GRAFICA_DE_PRUEBA, 'visible').series as (BarSeriesOption | LineSeriesOption)[];

        expect(con.slice(0, -2).map((s) => s.name)).toEqual(series().map((s) => s.name));
        expect(con.at(-2)).toMatchObject({ name: 'Mcdo Forecast', type: 'bar', stack: 'mercado', itemStyle: { color: GRAFICA_FORECAST } });
        expect(con.at(-1)).toMatchObject({ name: 'Marca A (Forecast)', symbol: 'diamond', itemStyle: { color: GRAFICA_OBJ_FORECAST } });
        expect(con[0]).toMatchObject({ name: 'Mcdo', stack: 'mercado' });
    });

    it('CA-11-20 solo se anima el forecast, durante un segundo y con los puntos de izquierda a derecha', () => {
        const forecast = { ...GRAFICA_DE_PRUEBA, forecast: GRAFICA_DE_PRUEBA.forecast.map((f) => ({ ...f, anual: [null, null, null, null, null, null, 0.13] })) };
        const opcion = opcionGrafica(forecast, 'visible');
        const con = opcion.series as (BarSeriesOption | LineSeriesOption)[];
        const demora = con.at(-1)!.animationDelay as (i: number | null) => number;

        expect(opcion.animation).toBe(false);
        expect(con.filter((s) => s.animation).map((s) => s.name)).toEqual(['Mcdo Forecast', 'Marca A (Forecast)']);
        expect(con.at(-2)!.animationDuration).toBe(1000);
        expect([demora(null), demora(6), demora(37)]).toEqual([0, 0, 800]);
        expect(demora(24)).toBeLessThan(demora(25));
    });

    it('CA-11-20 al apagarlo las barras bajan a cero y los rombos se van de derecha a izquierda en el mismo segundo', () => {
        const con = opcionGrafica(GRAFICA_DE_PRUEBA, 'saliendo').series as (BarSeriesOption | ScatterSeriesOption)[];
        const [barras, rombos] = con.slice(-2);
        const demora = rombos.animationDelayUpdate as (i: number) => number;

        expect(new Set(barras.data as (number | null)[])).toEqual(new Set([0, null]));
        expect(barras.animationDurationUpdate).toBe(1000);
        expect(rombos).toMatchObject({ symbolSize: 0, animationDurationUpdate: 200 });
        expect([demora(37), demora(0)]).toEqual([0, 800]);
        expect(demora(36)).toBeGreaterThan(demora(37));
    });

    it('CA-11-20 no anima si el sistema pide reducir el movimiento', () => {
        vi.stubGlobal('matchMedia', () => ({ matches: true }));
        const con = opcionGrafica(GRAFICA_DE_PRUEBA, 'visible').series as (BarSeriesOption | LineSeriesOption)[];
        vi.unstubAllGlobals();

        expect(con.some((s) => s.animation)).toBe(false);
    });

    it('CA-11-21 el recuadro solo lista las series con cifra, en su unidad y con los nombres escapados', () => {
        const opcion = opcionGrafica({ ...GRAFICA_DE_PRUEBA, filas: GRAFICA_DE_PRUEBA.filas.map((f) => (f.grupo === 'tq' ? { ...f, nombre: '<b>A</b>' } : f)) });
        const todas = opcion.series as (BarSeriesOption | LineSeriesOption)[];
        const { formatter } = opcion.tooltip as { formatter: (p: unknown) => string };
        const params = (valores: Record<number, number>) => todas.map((s, i) => ({ seriesIndex: i, seriesName: s.name, name: 'nov-26', marker: '', value: valores[i] ?? null }));

        const html = formatter(params({ 1: 46_000, 4: 0.11 }));

        expect(html).toContain('nov-26');
        expect(html).toContain('46,0');
        expect(html).toContain('11,0 %');
        expect(html).toContain('&lt;b&gt;A&lt;/b&gt;');
        expect(html).not.toContain('Mcdo IV Rev');
        expect(formatter(params({}))).toBe('');
    });
});

describe('opcionComparada', () => {
    const diferencias = ['+2,5 %', ...Array(11).fill('')];
    const de = (marca: string | null, etapa: EtapaComparacion = 'completa') =>
        opcionComparada(GRAFICA_DE_PRUEBA, marca, diferencias, etapa).series as (BarSeriesOption | ScatterSeriesOption)[];

    it('CA-12-10 deja el real, el plan, el forecast, las tendencias y la participación, sin competidores, normalizada ni PPTO', () => {
        expect(de('Marca A').map((s) => s.name)).toEqual([
            'Mcdo', 'Mcdo IV Rev', 'Marca A', 'Marca A (Obj IV Rev)', 'Tendencia de largo plazo', 'Tendencia de corto plazo', 'Mcdo Forecast', 'Marca A (Forecast)',
            'Diferencia contra el forecast',
        ]);
        expect(de(null).map((s) => s.name)).toContain('Total TQ Corp');
    });

    it('CA-12-10 la diferencia va sobre la barra más alta del mes y solo donde la hay', () => {
        const etiquetas = de('Marca A').at(-1)!;
        const { formatter } = etiquetas.label as { formatter: (p: { dataIndex: number }) => string };

        expect((etiquetas.data as (number | null)[]).map((v, i) => [i, v]).filter(([, v]) => v !== null)).toEqual([[26, 49_000]]);
        expect([formatter({ dataIndex: 26 }), formatter({ dataIndex: 27 })]).toEqual(['+2,5 %', '']);
    });

    it('CA-12-11 al llegar entran las tendencias, el plan, el forecast y las diferencias, en ese orden y en 3 segundos', () => {
        const series = de('Marca A', 'entrando');
        const inicio = (nombre: string) => series.find((s) => s.name === nombre)!.animationDelay as number;
        const orden = ['Tendencia de corto plazo', 'Mcdo IV Rev', 'Mcdo Forecast', 'Diferencia contra el forecast'].map(inicio);

        expect(series[0].animation).toBe(false);
        expect(orden).toEqual([...orden].sort((a, b) => a - b));
        expect(Math.max(...series.filter((s) => s.animation).map((s) => (s.animationDelay as number) + (s.animationDuration as number)))).toBeLessThanOrEqual(3000);
        expect(de('Marca A').some((s) => s.animation)).toBe(false);
    });

    it('CA-12-11 antes de llegar solo se ve el real, con el mismo espacio para lo demás', () => {
        const [espera, entrando] = [de('Marca A', 'espera'), de('Marca A', 'entrando')];

        expect(espera.filter((s) => s.itemStyle!.color !== 'transparent').map((s) => s.name)).toEqual(['Mcdo', 'Marca A']);
        expect(espera.map((s) => s.data)).toEqual(entrando.map((s) => s.data));
        expect(espera[1].id).not.toEqual(entrando[1].id);
    });
});
