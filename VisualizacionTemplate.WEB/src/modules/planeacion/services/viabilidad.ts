import type { BrechaForecast, Componente, EvaluacionViabilidad, Medida, PlanDeContexto, Semaforo, SolicitudSoMovil, Veredicto } from '../types/planeacion.types';
import { formatear } from './formato';

export const SEMAFORO: Record<Semaforo, string> = {
    verde: 'bg-success-soft text-success-fore', amarillo: 'bg-warning-soft text-warning-fore', rojo: 'bg-error-soft text-error-fore',
};
export const VEREDICTO: Record<Veredicto, { texto: string; semaforo: Semaforo; icono: string }> = {
    viable: { texto: 'Viable', semaforo: 'verde', icono: 'check_circle' },
    con_reservas: { texto: 'Viable con reservas', semaforo: 'amarillo', icono: 'warning' },
    poco_viable: { texto: 'Poco viable', semaforo: 'rojo', icono: 'cancel' },
};
export const VARIABLE: Record<BrechaForecast['variable'], string> = {
    mercado: 'Mercado', participacion: 'Participación', evacuacion: 'Evacuación', cobertura: 'Cobertura', colocacion: 'Colocación',
};

const estado: Record<Semaforo, string> = { verde: 'En rango', amarillo: 'Por fuera', rojo: 'Muy por fuera' };
export const textoEstado = (semaforo: Semaforo | null) => (semaforo ? estado[semaforo] : 'Sin datos');

const conSigno = (texto: string, valor: number) => {
    if (!/[1-9]/.test(texto)) return texto.replace('-', '');
    return valor > 0 ? `+${texto}` : texto;
};

export const razon = (valor: number | null) => formatear(valor, 'participacion');

export function rango({ minimo, maximo, promedio }: Medida): string {
    if (typeof promedio === 'number') return razon(promedio);
    if (maximo === null) return '—';
    if (minimo === null) return `hasta ${razon(maximo)}`;
    return minimo === maximo ? razon(maximo) : `${razon(minimo)} a ${razon(maximo)}`;
}

export function textoDiferencia({ variable, diferencia, porcentaje }: BrechaForecast): string {
    if (diferencia === null) return '—';
    if (variable === 'participacion') return puntos(diferencia);
    const absoluta = conSigno(formatear(diferencia, variable), diferencia);
    return porcentaje === null ? absoluta : `${absoluta} (${conSigno(razon(porcentaje), porcentaje)})`;
}

export const diferenciasDelMes = (porcentajes: (number | null)[]) =>
    porcentajes.map((p) => (p === null || !/[1-9]/.test(razon(p)) ? '' : conSigno(razon(p), p)));

export function fraseDelMercado({ ano, forecast, tendencias }: EvaluacionViabilidad): string {
    const contra = (valor: number | null | undefined, articulo: 'l' | ' la', referencia: string) => {
        if (valor === null || valor === undefined) return [];
        const texto = razon(Math.abs(valor));
        return [/[1-9]/.test(texto) ? `${texto} por ${valor > 0 ? 'encima' : 'debajo'} de${articulo} ${referencia}` : `igual a${articulo} ${referencia}`];
    };
    const partes = [
        ...contra(forecast.find((f) => f.variable === 'mercado')?.porcentaje, 'l', 'forecast'),
        ...contra(tendencias?.corto_plazo, ' la', 'tendencia de corto plazo'),
        ...contra(tendencias?.largo_plazo, ' la', 'tendencia de largo plazo'),
    ];
    const lista = [partes.slice(0, -1).join(', '), partes.at(-1)].filter(Boolean).join(partes.at(-1)?.startsWith('i') ? ' e ' : ' y ');
    return lista ? `En ${ano + 1} su plan de mercado queda ${lista}.` : 'No hay forecast ni tendencia para comparar.';
}

export function conSupuesto(solicitud: SolicitudSoMovil, participacion: number, linea: string, ano: number): PlanDeContexto[] {
    const { pais, tipo_venta, mercado, marca, planes } = solicitud;
    const esDelPlan = ({ contexto: c }: PlanDeContexto) => c.pais === pais && c.linea === linea && c.tipo_venta === tipo_venta && c.ano === ano;
    const propio = planes.find(esDelPlan) ?? { contexto: { pais, linea, tipo_venta, ano }, operaciones: [] };
    const valores = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, participacion]));
    return [
        ...planes.filter((p) => !esDelPlan(p)),
        { ...propio, operaciones: [...propio.operaciones, { tipo: 'fijar_celdas', variable: 'participacion', mercado, entidad: marca!, valores }] },
    ];
}

export const puntos = (valor: number | null | undefined) =>
    (valor === null || valor === undefined ? '—' : conSigno(razon(valor), valor).replace('%', 'pp'));

const GRAVEDAD: (Semaforo | null)[] = [null, 'verde', 'amarillo', 'rojo'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const ANOS_HISTORIA = [5, 4, 3, 2, 1];

export const claveMedida = (m: Medida) => `${m.variable}-${m.nombre}`;

export interface Trayecto {
    variable: 'mercado' | 'evacuacion';
    /** Celdas de SOMóvil (`data-celda`) y a qué cifra de Viabilidad (`data-destino`) llega cada una; sin destino solo se resaltan. */
    historia: [celda: string, destino?: string][];
    plan: [celda: string, destino?: string][];
    rotulo: string;
}

export function trayectoDe({ clave, medidas }: Componente): Trayecto | null {
    if (clave === 'ritmos') {
        const trimestres = [1, 2, 3, 4];
        return {
            variable: 'mercado', rotulo: 'Ritmos históricos trimestrales, promedio de 5 años sin atípicos',
            historia: trimestres.map((q) => [`prom-ritmo-t${q}`, `mercado-Trimestre ${q}-rango`]),
            plan: trimestres.map((q) => [`nueva_1-ritmo-t${q}`, `mercado-Trimestre ${q}-valor`]),
        };
    }
    if (clave !== 'crecimiento' && clave !== 'mensualizacion') return null;
    const [peor] = [...medidas].sort((a, b) => GRAVEDAD.indexOf(b.semaforo) - GRAVEDAD.indexOf(a.semaforo));
    if (!peor || peor.variable === 'participacion') return null;
    if (clave === 'crecimiento') {
        return {
            variable: peor.variable, rotulo: '% ∆ del total del año',
            historia: ANOS_HISTORIA.map((k) => [`real_${k}-var_ano`, `${claveMedida(peor)}-rango`]),
            plan: [['nueva_1-var_ano', `${claveMedida(peor)}-valor`]],
        };
    }
    const mes = `m${MESES.indexOf(peor.nombre) + 1}`;
    return {
        variable: peor.variable, rotulo: `${peor.nombre}, que se divide por el total del año`,
        historia: ANOS_HISTORIA.map((k) => [`real_${k}-${mes}`]), plan: [[`nueva_1-${mes}`]],
    };
}

export interface Caja {
    x: number;
    y: number;
    ancho: number;
    alto: number;
}

export function unir(cajas: Caja[]): Caja {
    const [x, y] = [Math.min(...cajas.map((c) => c.x)), Math.min(...cajas.map((c) => c.y))];
    return { x, y, ancho: Math.max(...cajas.map((c) => c.x + c.ancho)) - x, alto: Math.max(...cajas.map((c) => c.y + c.alto)) - y };
}

const ZOOM_MAXIMO = 1.6;
const AIRE = 0.85;

export function encuadre(caja: Caja, ancho: number, alto: number): string {
    const escala = Math.min((ancho * AIRE) / caja.ancho, (alto * AIRE) / caja.alto, ZOOM_MAXIMO);
    const [x, y] = [ancho / 2 - escala * (caja.x + caja.ancho / 2), alto / 2 - escala * (caja.y + caja.alto / 2)];
    return `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${escala.toFixed(4)})`;
}
