import type { Bloque, EspecificacionGrafico, Fila, RespuestaAsistente } from '../types/planeacion.types';

const TOTALES = { T1: 300, T2: 300, T3: 300, T4: 300, resto: 1200, ano: 1200 };
const fila = (clave: string, tipo: Fila['tipo'], entidad: string, variable: Fila['variable'], valor: number): Fila => ({
    clave, tipo, entidad, variable, valores: Array(12).fill(valor), estados: Array(12).fill('calculado'), totales: TOTALES,
});
export const BLOQUE: Bloque = {
    meses: Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`),
    cerrados: Array(12).fill(false),
    marcas: { 'Marca A': 'M1' },
    modos: { 'Marca A': Array(12).fill('evacuacion') },
    filas: [
        fila('mercado|M1', 'mercado', 'M1', 'mercado', 1000),
        fila('marca|Marca A|participacion', 'marca', 'Marca A', 'participacion', 0.1),
        fila('marca|Marca A|evacuacion', 'marca', 'Marca A', 'evacuacion', 100),
        fila('linea|evacuacion', 'linea', 'Total línea', 'evacuacion', 100),
    ],
    alertas: [],
};
export const GRAFICO: EspecificacionGrafico = {
    vista: 'plan_vs_forecast', titulo: 'Plan vs. forecast', tipo: 'combinado', categorias: BLOQUE.meses, formato: 'unidades',
    fuente: 'Mercados TQ sintético · corte 2026-10', series: [],
};
export const RESPUESTA: RespuestaAsistente = {
    texto: 'Preparé la propuesta.',
    viabilidad: { semaforo: 'verde', propuesta: 0.15, techo: 0.16, maximo_historico: 0.18, ganancia_competidores: 0.02 },
    graficos: [],
    propuesta: {
        titulo: 'Participación 2027 de Marca A en 15,0 %',
        razonamiento: 'Luce alcanzable.',
        operaciones: [{ tipo: 'fijar_restriccion', variable: 'participacion', entidad: 'Marca A', periodo: 'ano', valor: 0.15, metodo: 'estacionalidad' }],
        simulacion: { valida: true, errores: [], impactos: [{ entidad: 'Marca A', variable: 'evacuacion', antes: [], despues: [], total_antes: 1200, total_despues: 1800 }] },
    },
};
