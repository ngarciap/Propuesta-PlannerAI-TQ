import type { ColumnaSoMovil, Filtros } from '../types/planeacion.types';
import { formatear, interpretar } from './formato';

export type TipoFila = 'mes' | 'suma' | 'variacion';

export interface FilaSoMovil {
    clave: string;
    etiqueta: string;
    tipo: TipoFila;
    meses: number[];
    de?: string;
}

type Valor = number | null;
type PorClave = Record<string, ColumnaSoMovil>;

const NOMBRES_MES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const rango = (desde: number, hasta: number) => Array.from({ length: hasta - desde }, (_, i) => desde + i);
export const TRIMESTRES = [rango(0, 3), rango(3, 6), rango(6, 9), rango(9, 12)];

const variacionDe = (de: string): FilaSoMovil => ({ clave: `var_${de}`, etiqueta: '% ∆ +(-)', tipo: 'variacion', meses: [], de });

export const FILAS: FilaSoMovil[] = TRIMESTRES.flatMap((meses, q) => {
    const filas: FilaSoMovil[] = meses.map((m) => ({ clave: `m${m + 1}`, etiqueta: NOMBRES_MES[m], tipo: 'mes', meses: [m] }));
    filas.push({ clave: `t${q + 1}`, etiqueta: `${q + 1} TRIM`, tipo: 'suma', meses }, variacionDe(`t${q + 1}`));
    const acumulado = { 1: ['6m', '6 MES. ACUM.', 6], 2: ['9m', '9 MES. ACUM.', 9], 3: ['ano', 'TOTAL AÑO', 12] }[q] as
        [string, string, number] | undefined;
    if (acumulado) {
        const [clave, etiqueta, hasta] = acumulado;
        filas.push({ clave, etiqueta, tipo: 'suma', meses: rango(0, hasta) }, variacionDe(clave));
    }
    return filas;
});

const FILA_POR_CLAVE = Object.fromEntries(FILAS.map((f) => [f.clave, f]));
const finito = (v: Valor | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

function total(columna: ColumnaSoMovil, meses: number[]): Valor {
    const { valores, denominador } = columna;
    const presentes = meses.filter((m) => finito(valores[m]) && (!denominador || finito(denominador[m])));
    if (!presentes.length) return null;
    const suma = (serie: Valor[]) => presentes.reduce((acumulado, m) => acumulado + (serie[m] as number), 0);
    if (!denominador) return suma(valores);
    const den = suma(denominador);
    return den > 0 ? suma(valores) / den : null;
}

export function columnasDeParticipacion(evacuacion: ColumnaSoMovil[], mercado: ColumnaSoMovil[]): ColumnaSoMovil[] {
    const valoresDe = new Map(mercado.map((c) => [c.clave, c.valores]));
    return evacuacion.map((c) => (c.tipo === 'cifra' ? { ...c, denominador: valoresDe.get(c.clave) ?? [] } : c));
}

/** IND-14: base ÷ referencia sobre los meses en que la base tiene cifra. */
export function razon(base: ColumnaSoMovil, referencia: ColumnaSoMovil, fila: FilaSoMovil): Valor {
    const meses = fila.meses.filter((m) => finito(base.valores[m]));
    const [num, den] = [total(base, meses), total(referencia, meses)];
    return finito(num) && finito(den) && den !== 0 ? num / den : null;
}

/** IND-15: actual ÷ comparación − 1, solo si ambas son mayores que 0. */
export function variacion(actual: ColumnaSoMovil, comparacion: ColumnaSoMovil, fila: FilaSoMovil): Valor {
    const r = razon(actual, comparacion, fila);
    const a = total(actual, fila.meses);
    return finito(r) && r > 0 && finito(a) && a > 0 ? r - 1 : null;
}

export function celda(columna: ColumnaSoMovil, fila: FilaSoMovil, porClave: PorClave): Valor {
    if (columna.tipo === 'cifra') {
        if (fila.tipo !== 'variacion') return total(columna, fila.meses);
        const comparada = porClave[columna.comparar_con ?? ''];
        return comparada ? variacion(columna, comparada, FILA_POR_CLAVE[fila.de!]) : null;
    }
    if (fila.tipo === 'variacion') return null;
    const [base, referencia] = [porClave[columna.base ?? ''], porClave[columna.referencia ?? '']];
    if (!base || !referencia) return null;
    return columna.tipo === 'cumplimiento' ? razon(base, referencia, fila) : variacion(base, referencia, fila);
}

function trimestre(valores: Valor[] | undefined, q: number): Valor {
    if (!valores) return null;
    const meses = TRIMESTRES[q].map((m) => valores[m]);
    return meses.every(finito) ? meses.reduce((a, b) => a + b, 0) : null;
}

/** IND-16: T1 ÷ T4 de la columna comparada, T2 ÷ T1, T3 ÷ T2 y T4 ÷ T3; un trimestre incompleto no tiene ritmo. */
export function ritmos(columna: ColumnaSoMovil, porClave: PorClave): Valor[] {
    const t4Previo = trimestre(porClave[columna.comparar_con ?? '']?.valores, 3);
    return [0, 1, 2, 3].map((q) => {
        const num = trimestre(columna.valores, q);
        const den = q === 0 ? t4Previo : trimestre(columna.valores, q - 1);
        return finito(num) && finito(den) && den !== 0 ? num / den : null;
    });
}

export interface PromedioSinAtipicos {
    promedio: number;
    superior: number;
    inferior: number;
}

/** IND-17: promedio de los ritmos dentro de promedio ± una desviación estándar muestral, límites incluidos. */
export function promedioSinAtipicos(valores: Valor[]): PromedioSinAtipicos | null {
    const v = valores.filter(finito);
    if (v.length < 2) return null;
    const media = v.reduce((a, b) => a + b, 0) / v.length;
    const desviacion = Math.sqrt(v.reduce((a, b) => a + (b - media) ** 2, 0) / (v.length - 1));
    const [inferior, superior] = [media - desviacion, media + desviacion];
    const dentro = v.filter((x) => x >= inferior && x <= superior);
    return { promedio: dentro.reduce((a, b) => a + b, 0) / dentro.length, superior, inferior };
}

const FIJAS: Record<string, string> = {
    B: 'real_5', D: 'real_4', F: 'real_3', H: 'real_2', J: 'real_1', O: 'ppto', AQ: 'real', AR: 'cump_real', AS: 'var_real',
    AT: 'cump_real_rev', AV: 'ppto_1', BC: 'nueva_0', BE: 'nueva_1', BS: 'pron_0', BU: 'pron_1',
};
const DE_REVISION: Record<string, string> = { AJ: 'rev', AK: 'cump_rev', AN: 'aprox' };

/** El bloque de revisión del libro (AJ:AN) muestra la revisión visible del corte. */
export function claveDeColumna(letra: string, revision: number): string | null {
    return FIJAS[letra] ?? (DE_REVISION[letra] ? `${DE_REVISION[letra]}${revision}` : null);
}

const FILAS_EXCEL = ['m1', 'm2', 'm3', 't1', 'var_t1', 'm4', 'm5', 'm6', 't2', 'var_t2', '6m', 'var_6m', 'm7', 'm8', 'm9', 't3',
    'var_t3', '9m', 'var_9m', 'm10', 'm11', 'm12', 't4', 'var_t4', 'ano', 'var_ano'];
export const FILA_DE_EXCEL: Record<number, FilaSoMovil> = Object.fromEntries(FILAS_EXCEL.map((c, i) => [23 + i, FILA_POR_CLAVE[c]]));
export const RITMO_DE_EXCEL: Record<number, number> = { 59: 0, 60: 1, 61: 2, 62: 3 };

const mesesDe = (fila: FilaSoMovil) => (fila.tipo === 'variacion' ? FILA_POR_CLAVE[fila.de!].meses : fila.meses);

export const esRealDeNuevaProyeccion = (clave: string, fila: FilaSoMovil, mesCorte: number) =>
    clave === 'nueva_0' && fila.tipo !== 'variacion' && fila.meses.every((m) => m < mesCorte);

/** Qué celdas tienen fórmula en el libro: cada revisión desde su trimestre, el Cump. % de revisión solo en resúmenes. */
export function tieneContenido(clave: string, fila: FilaSoMovil): boolean {
    const revision = /^(rev|cump_rev)(\d)$/.exec(clave);
    if (revision) {
        const inicio = 3 * (Number(revision[2]) - 1);
        if (revision[1] === 'cump_rev') return fila.tipo === 'suma' && Math.max(...fila.meses) >= inicio;
        return mesesDe(fila).some((m) => m >= inicio);
    }
    if (clave === 'real') return fila.tipo !== 'variacion';
    if (clave === 'cump_real_rev') return fila.tipo === 'mes' || /^t\d$/.test(fila.clave);
    return true;
}

const ENTERO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const HASTA_UN_DECIMAL = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1, useGrouping: false });
const UN_DECIMAL = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const formatoDelta = (v: number) => `${HASTA_UN_DECIMAL.format(Math.round(v * 1000) / 10)}% ∆`;
export const formatoPorcentaje = (v: number) => `${ENTERO.format(Math.round(v * 100))}%`;
export const formatoRitmo = (v: number | null) => (v === null ? '' : `${UN_DECIMAL.format(v * 100)}%`);

/** El texto que muestra el libro: una cifra sin dato es 0 y una razón sin dato queda en blanco. */
export const FORMATO_SOM = {
    mostrar: (valor: Valor) => formatear(valor, 'participacion').replace(' %', ''),
    leer: (texto: string) => interpretar(texto, 'participacion'),
};

export function textoCelda(columna: ColumnaSoMovil, fila: FilaSoMovil, valor: Valor): string {
    if (!tieneContenido(columna.clave, fila)) return '';
    if (fila.tipo === 'variacion' || columna.tipo === 'variacion') return valor === null ? '' : formatoDelta(valor);
    if (columna.tipo === 'cumplimiento') return valor === null ? '' : formatoPorcentaje(valor);
    if (columna.denominador) return valor === null ? '' : FORMATO_SOM.mostrar(valor);
    return ENTERO.format(valor ?? 0);
}

export function moneda(pais: string): string {
    return pais === 'Colombia' ? '(MILLONES DE PESOS)' : '(MILES DE DÓLARES)';
}

export const encabezadoDeLectura = (titulo: string, f: Filtros): Record<string, string> => ({
    B17: `${titulo} - ${f.escenario}`, D18: f.pais, M18: `${f.linea ?? '(Todas)'} › ${f.mercado ?? '(Todos)'}`,
    M19: f.marca ?? '(Todas)', AR18: f.tipo_venta,
});
