import type { ColumnaSoMovil } from '../types/planeacion.types';

export type TipoFila = 'mes' | 'suma' | 'movil' | 'variacion';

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
}).concat([{ clave: 'movil', etiqueta: 'AÑO MOVIL', tipo: 'movil', meses: [] }, variacionDe('movil')]);

const FILA_POR_CLAVE = Object.fromEntries(FILAS.map((f) => [f.clave, f]));
const finito = (v: Valor | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

function sumar(valores: Valor[], meses: number[]): Valor {
    const presentes = meses.map((m) => valores[m]).filter(finito);
    return presentes.length ? presentes.reduce((a, b) => a + b, 0) : null;
}

/** RN-82: los 12 meses que terminan en el mes de corte; los anteriores al año salen de la columna con la que se compara. */
export function anoMovil(columna: ColumnaSoMovil, porClave: PorClave, corte: number): Valor {
    const propios = columna.valores.slice(0, corte);
    const previa = corte < 12 ? porClave[columna.comparar_con ?? '']?.valores.slice(corte) : [];
    if (!previa) return null;
    const meses = [...previa, ...propios];
    return meses.length === 12 && meses.every(finito) ? meses.reduce((a, b) => a + b, 0) : null;
}

function sumaDeFila(columna: ColumnaSoMovil, fila: FilaSoMovil, porClave: PorClave, corte: number): Valor {
    return fila.tipo === 'movil' ? anoMovil(columna, porClave, corte) : sumar(columna.valores, fila.meses);
}

/** IND-14: base ÷ referencia sobre los meses en que la base tiene cifra. */
export function razon(base: ColumnaSoMovil, referencia: ColumnaSoMovil, fila: FilaSoMovil, porClave: PorClave, corte: number): Valor {
    if (fila.tipo === 'movil') {
        const [b, r] = [anoMovil(base, porClave, corte), anoMovil(referencia, porClave, corte)];
        return finito(b) && finito(r) && r !== 0 ? b / r : null;
    }
    const meses = fila.meses.filter((m) => finito(base.valores[m]));
    const den = sumar(referencia.valores, meses);
    return meses.length && finito(den) && den !== 0 ? (sumar(base.valores, meses) as number) / den : null;
}

/** IND-15: actual ÷ comparación − 1, solo si ambas son mayores que 0. */
export function variacion(actual: ColumnaSoMovil, comparacion: ColumnaSoMovil, fila: FilaSoMovil, porClave: PorClave, corte: number): Valor {
    const r = razon(actual, comparacion, fila, porClave, corte);
    const a = fila.tipo === 'movil' ? anoMovil(actual, porClave, corte) : sumar(actual.valores, fila.meses);
    return finito(r) && r > 0 && finito(a) && a > 0 ? r - 1 : null;
}

export function celda(columna: ColumnaSoMovil, fila: FilaSoMovil, porClave: PorClave, corte: number): Valor {
    if (columna.tipo === 'cifra') {
        if (fila.tipo !== 'variacion') return sumaDeFila(columna, fila, porClave, corte);
        const comparada = porClave[columna.comparar_con ?? ''];
        return comparada ? variacion(columna, comparada, FILA_POR_CLAVE[fila.de!], porClave, corte) : null;
    }
    if (fila.tipo === 'variacion') return null;
    const [base, referencia] = [porClave[columna.base ?? ''], porClave[columna.referencia ?? '']];
    if (!base || !referencia) return null;
    return columna.tipo === 'cumplimiento'
        ? razon(base, referencia, fila, porClave, corte)
        : variacion(base, referencia, fila, porClave, corte);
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
