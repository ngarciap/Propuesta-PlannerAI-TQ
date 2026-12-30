import { describe, expect, it } from 'vitest';
import type { Componente, Medida } from '../types/planeacion.types';
import { diferenciasDelMes, encuadre, puntos, rango, textoDiferencia, trayectoDe, unir } from './viabilidad';

const medida = (variable: Medida['variable'], nombre: string, semaforo: Medida['semaforo']): Medida =>
    ({ variable, nombre, valor: 0.09, minimo: 0.02, maximo: 0.05, semaforo, datos: [] });
const componente = (clave: Componente['clave'], medidas: Medida[]): Componente => ({ clave, titulo: '', semaforo: null, lectura: '', margen: 0, medidas });

describe('textos de la viabilidad', () => {
    it('CV-08-01 la brecha lleva signo y la de participación va en puntos', () => {
        expect(textoDiferencia({ variable: 'mercado', diferencia: 100, porcentaje: 0.1 })).toBe('+100 (+10,0 %)');
        expect(textoDiferencia({ variable: 'participacion', diferencia: -0.012, porcentaje: -0.1 })).toBe('-1,2 pp');
        expect(textoDiferencia({ variable: 'colocacion', diferencia: null, porcentaje: null })).toBe('—');
    });

    it('una brecha que se redondea a cero no lleva signo', () => {
        expect(textoDiferencia({ variable: 'colocacion', diferencia: -0.2, porcentaje: -0.00001 })).toBe('0 (0,0 %)');
        expect(textoDiferencia({ variable: 'cobertura', diferencia: 0.0001, porcentaje: 0.0001 })).toBe('0,00 (0,0 %)');
    });

    it('CA-12-10 un mes que coincide con el forecast no lleva diferencia', () => {
        expect(diferenciasDelMes([0.025, -0.1, 0, 0.0001, null])).toEqual(['+2,5 %', '-10,0 %', '', '', '']);
    });

    it('un rango de un solo valor o sin mínimo se lee completo', () => {
        const m = medida('mercado', 'Año', 'rojo');
        expect(rango({ ...m, minimo: null })).toBe('hasta 5,0 %');
        expect(rango({ ...m, minimo: 0.05 })).toBe('5,0 %');
    });

    it('CV-20-02 los ritmos muestran el promedio sin atípicos y la diferencia en puntos', () => {
        expect(rango({ ...medida('mercado', 'Trimestre 1', 'verde'), promedio: 1.0025 })).toBe('100,3 %');
        expect([puntos(0.0275), puntos(-0.01), puntos(null)]).toEqual(['+2,8 pp', '-1,0 pp', '—']);
    });
});

describe('recorrido por SOMóvil', () => {
    it('CA-12-08 va a la variable y al período que más se salen', () => {
        const crecimiento = trayectoDe(componente('crecimiento', [medida('mercado', 'Año', 'verde'), medida('evacuacion', 'Año', 'rojo')]))!;
        const mes = trayectoDe(componente('mensualizacion', [medida('mercado', 'Enero', 'verde'), medida('mercado', 'Diciembre', 'amarillo')]))!;

        expect(crecimiento).toMatchObject({ variable: 'evacuacion', plan: [['nueva_1-var_ano', 'evacuacion-Año-valor']] });
        expect(mes).toMatchObject({ variable: 'mercado', plan: [['nueva_1-m12']] });
        expect(mes.historia[0]).toEqual(['real_5-m12']);
    });

    it('no hay recorrido para lo que SOMóvil no muestra', () => {
        expect(trayectoDe(componente('techo', [medida('participacion', 'Año', 'rojo')]))).toBeNull();
        expect(trayectoDe(componente('escenarios', [medida('mercado', 'Año', 'rojo')]))).toBeNull();
    });

    it('centra las celdas en el escenario sin acercarlas de más', () => {
        const caja = unir([{ x: 100, y: 100, ancho: 50, alto: 20 }, { x: 200, y: 140, ancho: 50, alto: 20 }]);

        expect(caja).toEqual({ x: 100, y: 100, ancho: 150, alto: 60 });
        expect(encuadre(caja, 1000, 400)).toBe('translate(220.0px, -8.0px) scale(1.6000)');
        expect(encuadre({ x: 0, y: 0, ancho: 2000, alto: 400 }, 1000, 400)).toBe('translate(75.0px, 115.0px) scale(0.4250)');
    });
});
