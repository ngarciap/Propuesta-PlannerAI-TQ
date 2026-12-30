import type { ReactNode } from 'react';
import {
    FILA_DE_EXCEL, FORMATO_SOM, RITMO_DE_EXCEL, celda, claveDeColumna, esRealDeNuevaProyeccion, formatoRitmo, promedioSinAtipicos, ritmos, textoCelda,
} from '../services/soMovil';
import type { ColumnaSoMovil } from '../types/planeacion.types';
import { Celda, PENDIENTE } from './Cuadricula';
import { ANCHO_TABLA, CELDAS, COLUMNAS, COMBINADAS, ESTILOS, FILAS } from './plantillaSoMovil';

export type VariableSoMovil = 'mercado' | 'evacuacion' | 'participacion';

const COLORES: Record<VariableSoMovil, string> = {
    mercado: '[--tabla-encabezado:var(--color-somovil-mercado)] [--tabla-mes:var(--color-somovil-mercado-mes)] '
        + '[--tabla-resumen:var(--color-somovil-mercado-trimestre)]',
    evacuacion: '[--tabla-encabezado:var(--color-somovil-evacuacion)] [--tabla-mes:var(--color-somovil-evacuacion-mes)] '
        + '[--tabla-resumen:var(--color-somovil-evacuacion-trimestre)]',
    participacion: '[--tabla-encabezado:var(--color-somovil-participacion)] [--tabla-mes:var(--color-somovil-participacion-mes)] '
        + '[--tabla-resumen:var(--color-somovil-participacion-trimestre)]',
};
const CELDA = 'px-[3px] whitespace-nowrap overflow-visible';
const COLUMNA_REAL = 'AQ';
const estiloDe = (id: string) => ESTILOS[CELDAS[id]?.[0] ?? 0];
const sinFondo = (clase: string) => clase.replace(/\bbg-\S+/g, '');
const aLaDerecha = (clase: string) => `${clase.replace(/\btext-(center|left)\b/g, '')} text-right`;

const CUBIERTAS = new Set<string>();
const LETRAS = COLUMNAS.map(([l]) => l);
const NUMEROS = FILAS.map(([f]) => f);
for (const [origen, [ancho, alto]] of Object.entries(COMBINADAS)) {
    const letra = origen.match(/^[A-Z]+/)![0];
    const fila = Number(origen.slice(letra.length));
    for (const f of NUMEROS.slice(NUMEROS.indexOf(fila), NUMEROS.indexOf(fila) + alto)) {
        for (const l of LETRAS.slice(LETRAS.indexOf(letra), LETRAS.indexOf(letra) + ancho)) {
            if (`${l}${f}` !== origen) CUBIERTAS.add(`${l}${f}`);
        }
    }
}

interface Edicion {
    fijados: Set<number>;
    pendientes: Set<number>;
    onEditar: (mes: number, valor: number | null) => void;
}

interface TablaSoMovilProps {
    variable: VariableSoMovil;
    columnas: ColumnaSoMovil[];
    revision: number;
    mesCorte: number;
    encabezado: Record<string, ReactNode>;
    edicion: Record<string, Edicion>;
}

export function TablaSoMovil({ variable, columnas, revision, mesCorte, encabezado, edicion }: TablaSoMovilProps) {
    const prefijo = variable === 'mercado' ? 'somovil' : `somovil-${variable}`;
    const porClave = Object.fromEntries(columnas.map((c) => [c.clave, c]));
    const historicas = columnas.filter((c) => c.historica);
    const columnaDe = (letra: string): ColumnaSoMovil | undefined => porClave[claveDeColumna(letra, revision) ?? ''];

    const contenido = (letra: string, fila: number): ReactNode => {
        const id = `${letra}${fila}`;
        if (id in encabezado) return encabezado[id];
        const columna = columnaDe(letra);
        if (columna && (fila === 21 || fila === 22)) return fila === 21 ? columna.titulo : columna.subtitulo;
        const filaInforme = FILA_DE_EXCEL[fila];
        if (columna && filaInforme) return textoCelda(columna, filaInforme, celda(columna, filaInforme, porClave));
        const trimestre = RITMO_DE_EXCEL[fila];
        if (trimestre !== undefined) {
            if (letra === 'M') return formatoRitmo(promedioSinAtipicos(historicas.map((c) => ritmos(c, porClave)[trimestre]))?.promedio ?? null);
            if (columna?.tipo === 'cifra') return formatoRitmo(ritmos(columna, porClave)[trimestre]);
        }
        return CELDAS[id]?.[1] ?? '';
    };

    const testIdDe = (letra: string, fila: number): string | undefined => {
        const columna = columnaDe(letra);
        if (columna && FILA_DE_EXCEL[fila]) return `${prefijo}-${columna.clave}-${FILA_DE_EXCEL[fila].clave}`;
        if (letra === 'M' && RITMO_DE_EXCEL[fila] !== undefined) return `${prefijo}-ritmo-t${RITMO_DE_EXCEL[fila] + 1}-prom`;
        return undefined;
    };

    const celdaDe = (letra: string, fila: number): string | undefined => {
        const columna = columnaDe(letra);
        if (letra === 'M' && RITMO_DE_EXCEL[fila] !== undefined) return `prom-ritmo-t${RITMO_DE_EXCEL[fila] + 1}`;
        const nombre = FILA_DE_EXCEL[fila]?.clave ?? (RITMO_DE_EXCEL[fila] === undefined ? undefined : `ritmo-t${RITMO_DE_EXCEL[fila] + 1}`);
        return columna && nombre && `${columna.clave}-${nombre}`;
    };

    const dibujarFila = (fila: number, alto: string) => {
        const filaInforme = FILA_DE_EXCEL[fila];
        const trimestre = RITMO_DE_EXCEL[fila];
        const testId = filaInforme ? `${prefijo}-fila-${filaInforme.clave}` : trimestre !== undefined ? `${prefijo}-ritmo-t${trimestre + 1}` : undefined;
        return (
            <tr key={fila} data-testid={testId} className={alto}>
                {COLUMNAS.map(([letra]) => {
                    const id = `${letra}${fila}`;
                    if (CUBIERTAS.has(id)) return null;
                    const columna = columnaDe(letra);
                    const numerica = (columna !== undefined && (filaInforme !== undefined || trimestre !== undefined))
                        || (letra === 'M' && trimestre !== undefined);
                    const esReal = columna && filaInforme && esRealDeNuevaProyeccion(columna.clave, filaInforme, mesCorte);
                    const estilo = `${CELDA} ${esReal ? `${estiloDe(`${COLUMNA_REAL}${fila}`)} bg-white` : estiloDe(id)}`;
                    const clase = numerica ? aLaDerecha(estilo) : estilo;
                    if (columna?.editable && filaInforme?.tipo === 'mes' && !esReal) {
                        const { fijados, pendientes, onEditar } = edicion[columna.clave];
                        const mes = filaInforme.meses[0] + 1;
                        const base = pendientes.has(mes) ? sinFondo(clase) : clase;
                        return (
                            <Celda key={letra} testId={testIdDe(letra, fila)!} variable={variable} editable base={base}
                                navegacion={{ columna: columna.clave, siguiente: 'abajo' }}
                                formato={variable === 'participacion' ? FORMATO_SOM : undefined}
                                valor={celda(columna, filaInforme, porClave)}
                                titulo={`${filaInforme.etiqueta} ${columna.subtitulo}${pendientes.has(mes) ? ' · sin guardar' : fijados.has(mes) ? ' · fijado' : ''}`}
                                clase={pendientes.has(mes) ? PENDIENTE : ''} onCambiar={(v) => onEditar(mes, v)} />
                        );
                    }
                    const [ancho, altoCombinado] = COMBINADAS[id] ?? [1, 1];
                    return (
                        <td key={letra} data-testid={testIdDe(letra, fila)} data-celda={celdaDe(letra, fila)} colSpan={ancho > 1 ? ancho : undefined}
                            rowSpan={altoCombinado > 1 ? altoCombinado : undefined} className={clase}>
                            {contenido(letra, fila)}
                        </td>
                    );
                })}
            </tr>
        );
    };
    const grupo = (desde: number, hasta: number) => FILAS.filter(([f]) => f >= desde && f <= hasta).map(([f, alto]) => dibujarFila(f, alto));
    const conRitmos = variable !== 'participacion';
    const sufijo = variable === 'mercado' ? '' : `-${variable}`;

    return (
        <table data-testid={`somovil-tabla-${variable}`} className={`table-fixed border-collapse ${ANCHO_TABLA} ${COLORES[variable]}`}>
            <colgroup>{COLUMNAS.map(([letra, ancho]) => <col key={letra} className={ancho} />)}</colgroup>
            <tbody data-testid={`planeacion-somovil-filtros${sufijo}`}>{grupo(17, 20)}</tbody>
            <tbody>{grupo(21, conRitmos ? 50 : 49)}</tbody>
            {conRitmos && <tbody data-testid={`planeacion-somovil-ritmos${sufijo}`}>{grupo(51, 68)}</tbody>}
        </table>
    );
}
