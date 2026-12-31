import type { Bloque, Contextos, EspecificacionGrafico, Fila, FilaGrafica, Grafica, RespuestaAsistente } from '../types/planeacion.types';

const TOTALES = { T1: 300, T2: 300, T3: 300, T4: 300, resto: 1200, ano: 1200 };
const fila = (clave: string, tipo: Fila['tipo'], entidad: string, variable: Fila['variable'], valor: number): Fila => ({
    clave, tipo, entidad, variable, valores: Array(12).fill(valor), estados: Array(12).fill('calculado'), totales: TOTALES,
});
export const CONTEXTOS: Contextos = {
    paises: ['Colombia'], lineas: ['Analgésicos', 'Vitaminas'], tipos_venta: ['Comercial'], anos: [2026, 2027],
    mercados: [
        { pais: 'Colombia', linea: 'Analgésicos', nombre: 'M1', marcas: ['Marca A'] },
        { pais: 'Colombia', linea: 'Vitaminas', nombre: 'M2', marcas: ['Marca D'] },
    ],
    inicial: { pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'M1', marca: 'Marca A' },
};
export const BLOQUE: Bloque = {
    meses: Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`),
    cerrados: Array(12).fill(false),
    marcas: { 'Marca A': { mercado: 'M1', marca: 'Marca A' } },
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
    acciones: [{ agente: 'planificador', herramienta: 'fijar_celdas', parametros: { variable: 'participacion' } }],
    viabilidad: { semaforo: 'verde', propuesta: 0.15, techo: 0.16, maximo_historico: 0.18, ganancia_competidores: 0.02 },
    graficos: [],
    propuesta: {
        titulo: 'Participación 2027 de Marca A en 15,0 %',
        razonamiento: 'Luce alcanzable.',
        operaciones: [{ tipo: 'fijar_restriccion', variable: 'participacion', mercado: 'M1', entidad: 'Marca A', periodo: 'ano', valor: 0.15, metodo: 'estacionalidad' }],
        simulacion: { valida: true, errores: [], impactos: [{ entidad: 'Marca A', variable: 'evacuacion', antes: [], despues: [], total_antes: 1200, total_despues: 1800 }] },
    },
};

const mensual = (valor: number, desde = 0, hasta = 30) => Array.from({ length: 30 }, (_, i) => (i >= desde && i < hasta ? valor : null));
const filaGrafica = (grupo: FilaGrafica['grupo'], nombre: string, valor: number, desde?: number, hasta?: number): FilaGrafica => ({
    grupo, nombre, anual: Array(7).fill(valor), mensual: mensual(valor, desde, hasta), editable: false,
});
export const GRAFICA_DE_PRUEBA: Grafica = {
    ano: 2026, mes_corte: 10, escenario: '4TA. REV.', linea_del_mercado: null, mercados: ['Dolor y fiebre', 'Antigripales'], marcas: [],
    anos: [2021, 2022, 2023, 2024, 2025, 2026, 2027],
    periodos: Array.from({ length: 30 }, (_, i) => `${2025 + Math.floor((i + 6) / 12)}-${String(((i + 6) % 12) + 1).padStart(2, '0')}`),
    filas: [
        filaGrafica('real', 'Mcdo', 45_000, 0, 16),
        filaGrafica('ppto', 'Mcdo Ppto 2026', 46_000, 6, 18),
        filaGrafica('escenario', 'Mcdo IV Rev', 47_000, 15),
        filaGrafica('normalizada', 'Vta Normalizada', 0.08),
        filaGrafica('tq', 'Marca A', 0.1, 0, 16),
        filaGrafica('competidor', 'Competidor 1', 0.2, 0, 16),
        filaGrafica('resto', 'Resto de Competidores', 0.7, 0, 16),
        filaGrafica('total_tq', 'Total TQ Corp', 0.1, 0, 16),
        filaGrafica('obj_ppto', 'Marca A (Obj Ppto 2026)', 0.11, 6, 18),
        filaGrafica('obj_escenario', 'Marca A (Obj IV Rev)', 0.12, 15),
    ],
    forecast: [
        filaGrafica('forecast', 'Mcdo Forecast', 49_000, 16),
        filaGrafica('obj_forecast', 'Marca A (Forecast)', 0.13, 16),
    ],
    tendencia_corta: mensual(48_000, 3), tendencia_larga: mensual(47_500), tendencia_anual: Array(7).fill(44_000), total_ano: 540_000,
};
