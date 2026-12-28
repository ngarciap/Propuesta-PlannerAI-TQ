import { describe, expect, it } from 'vitest';
import type { ColumnaSoMovil } from '../types/planeacion.types';
import {
    FILAS, FILA_DE_EXCEL, celda, claveDeColumna, columnasDeParticipacion, formatoDelta, formatoPorcentaje, formatoRitmo, moneda,
    promedioSinAtipicos, ritmos, textoCelda, tieneContenido,
} from './soMovil';

const col = (clave: string, valores: (number | null)[], extra: Partial<ColumnaSoMovil> = {}): ColumnaSoMovil => ({
    clave, tipo: 'cifra', titulo: '', subtitulo: '', valores, comparar_con: null, base: null, referencia: null,
    editable: false, historica: false, ...extra,
});
const derivada = (tipo: 'cumplimiento' | 'variacion', base: string, referencia: string) =>
    col(`${tipo}_${base}`, [], { tipo, base, referencia });
const fila = (clave: string) => FILAS.find((f) => f.clave === clave)!;
const porClave = (...columnas: ColumnaSoMovil[]) => Object.fromEntries(columnas.map((c) => [c.clave, c]));
const doce = (v: number) => Array<number>(12).fill(v);

describe('filas del informe SO Móvil', () => {
    it('siguen el orden del libro', () => {
        expect(FILAS.map((f) => f.etiqueta)).toEqual([
            'ENE', 'FEB', 'MAR', '1 TRIM', '% ∆ +(-)', 'ABR', 'MAY', 'JUN', '2 TRIM', '% ∆ +(-)', '6 MES. ACUM.', '% ∆ +(-)',
            'JUL', 'AGO', 'SEP', '3 TRIM', '% ∆ +(-)', '9 MES. ACUM.', '% ∆ +(-)', 'OCT', 'NOV', 'DIC', '4 TRIM', '% ∆ +(-)',
            'TOTAL AÑO', '% ∆ +(-)',
        ]);
    });

    it('suman trimestres y acumulados', () => {
        const c = col('a', doce(10));

        expect(celda(c, fila('t2'), porClave(c))).toBe(30);
        expect(celda(c, fila('9m'), porClave(c))).toBe(90);
        expect(celda(c, fila('ano'), porClave(c))).toBe(120);
    });
});

describe('IND-14 Cumplimiento', () => {
    it('CV-14-01: real del trimestre 1.050 contra PPTO 1.000 da 105,0 %', () => {
        const real = col('real', [350, 350, 350, ...doce(0).slice(3)]);
        const ppto = col('ppto', doce(1000 / 3));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('t1'), porClave(real, ppto))).toBeCloseTo(1.05);
    });

    it('CV-14-02: en un trimestre incompleto solo compara los meses con real', () => {
        const real = col('real', [...doce(110).slice(0, 10), null, null]);
        const ppto = col('ppto', doce(100));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('t4'), porClave(real, ppto))).toBeCloseTo(1.1);
    });

    it('con referencia 0 queda vacío', () => {
        const real = col('real', doce(5));
        const ppto = col('ppto', doce(0));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('m1'), porClave(real, ppto))).toBeNull();
    });
});

describe('IND-15 Variación', () => {
    it('CV-15-01: total año 1.100 contra 1.000 el año anterior da 10,0 %', () => {
        const anterior = col('anterior', doce(1000 / 12));
        const actual = col('actual', doce(1100 / 12), { comparar_con: 'anterior' });

        expect(celda(actual, fila('var_ano'), porClave(anterior, actual))).toBeCloseTo(0.1);
    });

    it('CV-15-02: total año 1.100 contra 0 el año anterior queda vacío', () => {
        const anterior = col('anterior', doce(0));
        const actual = col('actual', doce(1100 / 12), { comparar_con: 'anterior' });

        expect(celda(actual, fila('var_ano'), porClave(anterior, actual))).toBeNull();
    });

    it('la columna % ∆ compara mes a mes la base contra su referencia', () => {
        const real = col('real', doce(120));
        const anterior = col('anterior', doce(100));

        expect(celda(derivada('variacion', 'real', 'anterior'), fila('m3'), porClave(real, anterior))).toBeCloseTo(0.2);
    });
});

describe('IND-16 Ritmo trimestral', () => {
    it('CV-16-01: T4 del año anterior 1.000 y T1 900 da 0,90', () => {
        const anterior = col('anterior', [...doce(0).slice(0, 9), 300, 300, 400]);
        const actual = col('actual', [300, 300, 300, 300, 300, 300, 300, 300, 300, 300, 300, 300], { comparar_con: 'anterior' });

        expect(ritmos(actual, porClave(anterior, actual))).toEqual([0.9, 1, 1, 1]);
    });

    it('un trimestre incompleto no tiene ritmo', () => {
        const actual = col('actual', [...doce(10).slice(0, 10), null, null]);

        expect(ritmos(actual, porClave(actual))).toEqual([null, 1, 1, null]);
    });
});

describe('IND-17 Ritmo promedio sin atípicos', () => {
    it('CV-17-01: descarta 1,30 y promedia 1,0025', () => {
        const r = promedioSinAtipicos([1.0, 1.02, 0.98, 1.01, 1.3])!;

        expect(r.promedio).toBeCloseTo(1.0025, 6);
        expect(r.superior).toBeCloseTo(1.1959, 4);
        expect(r.inferior).toBeCloseTo(0.9281, 4);
    });

    it('ignora los ritmos vacíos y con menos de dos queda vacío', () => {
        expect(promedioSinAtipicos([null, 1.0, 1.0])!.promedio).toBe(1);
        expect(promedioSinAtipicos([null, 1.2])).toBeNull();
    });
});

describe('presentación del libro SO MOVIL', () => {
    it('el bloque de revisión muestra la revisión visible y las demás columnas son fijas', () => {
        expect(claveDeColumna('AJ', 2)).toBe('rev2');
        expect(claveDeColumna('AK', 4)).toBe('cump_rev4');
        expect(claveDeColumna('AN', 3)).toBe('aprox3');
        expect(claveDeColumna('BE', 4)).toBe('nueva_1');
        expect(claveDeColumna('L', 4)).toBeNull();
    });

    it('las filas 23 a 48 del libro son las del informe', () => {
        expect(FILA_DE_EXCEL[23].clave).toBe('m1');
        expect(FILA_DE_EXCEL[33].clave).toBe('6m');
        expect(FILA_DE_EXCEL[48].clave).toBe('var_ano');
    });

    it('cada revisión tiene cifras desde su trimestre y su Cump. % solo en los resúmenes que lo alcanzan', () => {
        expect(tieneContenido('rev2', fila('m3'))).toBe(false);
        expect(tieneContenido('rev2', fila('m4'))).toBe(true);
        expect(tieneContenido('rev2', fila('var_t1'))).toBe(false);
        expect(tieneContenido('rev2', fila('6m'))).toBe(true);
        expect(tieneContenido('cump_rev4', fila('9m'))).toBe(false);
        expect(tieneContenido('cump_rev4', fila('t4'))).toBe(true);
        expect(tieneContenido('cump_rev1', fila('m1'))).toBe(false);
    });

    it('el REAL no tiene % ∆ por fila y el Cump. % de revisión vigente no va en acumulados', () => {
        expect(tieneContenido('real', fila('var_t1'))).toBe(false);
        expect(tieneContenido('cump_real_rev', fila('t2'))).toBe(true);
        expect(tieneContenido('cump_real_rev', fila('ano'))).toBe(false);
    });

    it('escribe las cifras con los formatos del libro', () => {
        const c = col('real_1', doce(1000));

        expect(textoCelda(c, fila('m1'), null)).toBe('0');
        expect(textoCelda(c, fila('ano'), 12345)).toBe('12.345');
        expect(textoCelda(c, fila('var_ano'), null)).toBe('');
        expect(textoCelda(derivada('cumplimiento', 'real', 'ppto'), fila('m1'), 1.054)).toBe('105%');
        expect(formatoDelta(0.1)).toBe('10% ∆');
        expect(formatoDelta(-0.0549)).toBe('-5,5% ∆');
        expect(formatoDelta(12.3456)).toBe('1234,6% ∆');
        expect(formatoPorcentaje(0.996)).toBe('100%');
        expect(formatoRitmo(0.9)).toBe('90,0%');
        expect(formatoRitmo(null)).toBe('');
    });

    it('la moneda del título sigue el país', () => {
        expect(moneda('Colombia')).toBe('(MILLONES DE PESOS)');
        expect(moneda('Ecuador')).toBe('(MILES DE DÓLARES)');
    });
});

describe('IND-02 Participación en SO Móvil', () => {
    const participacion = (evacuacion: ColumnaSoMovil[], mercado: ColumnaSoMovil[]) =>
        porClave(...columnasDeParticipacion(evacuacion, mercado));

    it('CV-02-01 CA-09-20: los períodos dividen la evacuación entre el mercado, sin promediar los meses', () => {
        const p = participacion([col('a', [100, 600, 0, ...doce(50).slice(3)])], [col('a', [1000, 3000, 0, ...doce(500).slice(3)])]);

        expect(celda(p.a, fila('m1'), p)).toBeCloseTo(0.1);
        expect(celda(p.a, fila('t1'), p)).toBeCloseTo(0.175);
        expect(celda(p.a, fila('6m'), p)).toBeCloseTo(850 / 5500);
        expect(celda(p.a, fila('9m'), p)).toBeCloseTo(1000 / 7000);
        expect(celda(p.a, fila('ano'), p)).toBeCloseTo(1150 / 8500);
    });

    it('solo usa los meses con ambas cifras, y sin mercado queda en blanco', () => {
        const p = participacion([col('a', [100, null, null, ...doce(0).slice(3)])], [col('a', [1000, 1000, 1000, ...doce(0).slice(3)])]);

        expect(celda(p.a, fila('t1'), p)).toBeCloseTo(0.1);
        expect(celda(p.a, fila('t2'), p)).toBeNull();
        expect(textoCelda(p.a, fila('t2'), null)).toBe('');
        expect(textoCelda(p.a, fila('t1'), 0.1234)).toBe('12,3 %');
    });

    it('el % ∆ y el Cump. % son relativos: de 10 % a 11 % es 10 % ∆ y 110 %', () => {
        const p = participacion(
            [col('ppto', doce(10)), col('real', doce(22), { comparar_con: 'ppto' }), derivada('cumplimiento', 'real', 'ppto')],
            [col('ppto', doce(100)), col('real', doce(200))],
        );

        expect(celda(p.real, fila('var_ano'), p)).toBeCloseTo(0.1);
        expect(celda(p.cumplimiento_real, fila('ano'), p)).toBeCloseTo(1.1);
    });
});
