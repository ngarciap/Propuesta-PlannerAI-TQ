import { describe, expect, it } from 'vitest';
import type { ColumnaSoMovil } from '../types/planeacion.types';
import { FILAS, anoMovil, celda, promedioSinAtipicos, ritmos } from './soMovil';

const col = (clave: string, valores: (number | null)[], extra: Partial<ColumnaSoMovil> = {}): ColumnaSoMovil => ({
    clave, tipo: 'cifra', grupo: '', titulo: '', subtitulo: '', valores, comparar_con: null, base: null, referencia: null,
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
            'TOTAL AÑO', '% ∆ +(-)', 'AÑO MOVIL', '% ∆ +(-)',
        ]);
    });

    it('suman trimestres y acumulados', () => {
        const c = col('a', doce(10));

        expect(celda(c, fila('t2'), porClave(c), 10)).toBe(30);
        expect(celda(c, fila('9m'), porClave(c), 10)).toBe(90);
        expect(celda(c, fila('ano'), porClave(c), 10)).toBe(120);
    });
});

describe('IND-14 Cumplimiento', () => {
    it('CV-14-01: real del trimestre 1.050 contra PPTO 1.000 da 105,0 %', () => {
        const real = col('real', [350, 350, 350, ...doce(0).slice(3)]);
        const ppto = col('ppto', doce(1000 / 3));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('t1'), porClave(real, ppto), 10)).toBeCloseTo(1.05);
    });

    it('CV-14-02: en un trimestre incompleto solo compara los meses con real', () => {
        const real = col('real', [...doce(110).slice(0, 10), null, null]);
        const ppto = col('ppto', doce(100));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('t4'), porClave(real, ppto), 10)).toBeCloseTo(1.1);
    });

    it('con referencia 0 queda vacío', () => {
        const real = col('real', doce(5));
        const ppto = col('ppto', doce(0));

        expect(celda(derivada('cumplimiento', 'real', 'ppto'), fila('m1'), porClave(real, ppto), 10)).toBeNull();
    });
});

describe('IND-15 Variación', () => {
    it('CV-15-01: total año 1.100 contra 1.000 el año anterior da 10,0 %', () => {
        const anterior = col('anterior', doce(1000 / 12));
        const actual = col('actual', doce(1100 / 12), { comparar_con: 'anterior' });

        expect(celda(actual, fila('var_ano'), porClave(anterior, actual), 12)).toBeCloseTo(0.1);
    });

    it('CV-15-02: total año 1.100 contra 0 el año anterior queda vacío', () => {
        const anterior = col('anterior', doce(0));
        const actual = col('actual', doce(1100 / 12), { comparar_con: 'anterior' });

        expect(celda(actual, fila('var_ano'), porClave(anterior, actual), 12)).toBeNull();
    });

    it('la columna % ∆ compara mes a mes la base contra su referencia', () => {
        const real = col('real', doce(120));
        const anterior = col('anterior', doce(100));

        expect(celda(derivada('variacion', 'real', 'anterior'), fila('m3'), porClave(real, anterior), 10)).toBeCloseTo(0.2);
    });
});

describe('año móvil (RN-82)', () => {
    it('toma los meses posteriores al corte de la columna comparada', () => {
        const anterior = col('anterior', doce(1));
        const actual = col('actual', doce(10), { comparar_con: 'anterior' });

        expect(anoMovil(actual, porClave(anterior, actual), 10)).toBe(10 * 10 + 2 * 1);
    });

    it('sin columna comparada queda vacío, y con corte en diciembre es el total año', () => {
        const sola = col('sola', doce(10));

        expect(anoMovil(sola, porClave(sola), 10)).toBeNull();
        expect(anoMovil(sola, porClave(sola), 12)).toBe(120);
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
