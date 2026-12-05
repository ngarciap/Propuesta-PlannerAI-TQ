import type { VariableFila } from '../types/planeacion.types';

const ENTERO = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });
const UN_DECIMAL = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const DOS_DECIMALES = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function formatear(valor: number | null, variable: VariableFila): string {
    if (valor === null || !Number.isFinite(valor)) return '—';
    if (variable === 'participacion') return `${UN_DECIMAL.format(valor * 100)} %`;
    if (variable === 'cobertura') return DOS_DECIMALES.format(valor);
    if (variable === 'dias_inventario') return UN_DECIMAL.format(valor);
    return ENTERO.format(valor);
}

export function formatearCifra(valor: number | null, formato: 'unidades' | 'porcentaje' | 'indice' = 'unidades'): string {
    if (valor === null || !Number.isFinite(valor)) return '—';
    if (formato === 'porcentaje') return `${UN_DECIMAL.format(valor * 100)} %`;
    if (formato === 'indice') return DOS_DECIMALES.format(valor);
    return ENTERO.format(valor);
}

/** Lo que escribe el Planner: participación en %, cobertura con coma decimal y cifras con punto de miles. */
export function interpretar(texto: string, variable: VariableFila): number | null {
    const limpio = texto.trim().replace('%', '').trim();
    if (limpio === '') return null;
    const decimal = variable === 'participacion' || variable === 'cobertura'
        ? limpio.replace(',', '.')
        : limpio.replace(/\./g, '').replace(',', '.');
    const valor = Number(decimal);
    if (!Number.isFinite(valor) || valor < 0) return Number.NaN;
    return variable === 'participacion' ? valor / 100 : valor;
}
