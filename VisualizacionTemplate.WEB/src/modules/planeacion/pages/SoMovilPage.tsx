import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import { planeacionService } from '../services/PlaneacionService';
import {
    FILA_DE_EXCEL, RITMO_DE_EXCEL, celda, claveDeColumna, formatoRitmo, moneda, promedioSinAtipicos, ritmos, textoCelda,
} from '../services/soMovil';
import type { ColumnaSoMovil, Contextos, Escenario, FijarCeldas, Operacion, SoMovil } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { usePublicarContexto } from './useAsistente';
import { Celda, PENDIENTE } from './Cuadricula';
import { ANCHO_TABLA, CELDAS, COLUMNAS, COMBINADAS, ESTILOS, FILAS } from './plantillaSoMovil';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { claveDePlan, sinGuardar, usePlanes, type Planes } from './usePlanes';

const ESCENARIOS: Escenario[] = ['PPTO', '1RA. REV.', '2DA. REV.', '3RA. REV.', '4TA. REV.'];
const TODOS = '';
const CELDA = 'px-[3px] whitespace-nowrap overflow-visible';
const aLaDerecha = (clase: string) => `${clase.replace(/\btext-(center|left)\b/g, '')} text-right`;
const LISTA = 'bg-transparent font-normal outline-none cursor-pointer';

interface Filtros {
    escenario: Escenario;
    pais: string;
    tipo_venta: string;
    linea: string | null;
    mercado: string | null;
}

interface ListaProps {
    testId: string;
    etiqueta: string;
    valor: string;
    opciones: string[];
    todos?: string;
    onCambiar: (valor: string) => void;
}

function Lista({ testId, etiqueta, valor, opciones, todos, onCambiar }: ListaProps) {
    return (
        <select data-testid={testId} aria-label={etiqueta} value={valor} onChange={(e) => onCambiar(e.target.value)} className={LISTA}>
            {todos && <option value={TODOS}>{todos}</option>}
            {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
    );
}

const delMercado = (operaciones: Operacion[], mercado: string) =>
    operaciones.filter((op): op is FijarCeldas => op.tipo === 'fijar_celdas' && op.variable === 'mercado' && op.entidad === mercado);

function mesesFijados(operaciones: Operacion[], mercado: string): Set<number> {
    const fijados = new Set<number>();
    for (const op of delMercado(operaciones, mercado)) {
        for (const [mes, valor] of Object.entries(op.valores)) {
            if (valor === null) fijados.delete(Number(mes)); else fijados.add(Number(mes));
        }
    }
    return fijados;
}

const mesesTocados = (operaciones: Operacion[], mercado: string) =>
    new Set(delMercado(operaciones, mercado).flatMap((op) => Object.keys(op.valores).map(Number)));

export default function SoMovilPage() {
    const { planes, setPlanes, guardados, cambios, guardando, guardar, descartar } = usePlanes();
    const { confirmar, aviso } = useConfirmarSinGuardar(cambios, descartar);
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const [filtros, setFiltros] = useState<Filtros | null>(null);
    const [informe, setInforme] = useState<SoMovil | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const informeRef = useRef<HTMLElement>(null);
    const asistenteAbierto = useOutletContext<{ asistenteAbierto: boolean } | null>()?.asistenteAbierto ?? false;
    const hayInforme = informe !== null;
    const planesActuales = useRef(planes);
    planesActuales.current = planes;
    const consultados = useRef<Planes | null>(null);

    const consultar = useCallback(async (f: Filtros, p: Planes) => {
        const id = ++ultimaSolicitud.current;
        consultados.current = p;
        setCargando(true);
        try {
            const nuevo = await planeacionService.soMovil({ ...f, planes: Object.values(p) });
            if (id !== ultimaSolicitud.current) return false;
            setInforme(nuevo);
            setError(null);
            return true;
        } catch (e) {
            if (id === ultimaSolicitud.current) setError((e as Error).message);
            return false;
        } finally {
            if (id === ultimaSolicitud.current) setCargando(false);
        }
    }, []);

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                const tipoVenta = c.tipos_venta.includes('Comercial') ? 'Comercial' : c.tipos_venta[0];
                setFiltros({ escenario: 'PPTO', pais: c.paises[0], tipo_venta: tipoVenta, linea: c.lineas[0], mercado: null });
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, []);

    useEffect(() => {
        const el = informeRef.current;
        if (!asistenteAbierto || !el || typeof ResizeObserver === 'undefined') return;
        const alFinal = () => { el.scrollLeft = el.scrollWidth; };
        alFinal();
        const observador = new ResizeObserver(alFinal);
        observador.observe(el);
        const fin = setTimeout(() => observador.disconnect(), 600);
        return () => { clearTimeout(fin); observador.disconnect(); };
    }, [asistenteAbierto, hayInforme]);

    useEffect(() => {
        if (filtros) void consultar(filtros, planesActuales.current);
    }, [filtros, consultar]);

    useEffect(() => {
        if (filtros && consultados.current !== null && planes !== consultados.current) void consultar(filtros, planes);
    }, [planes, filtros, consultar]);

    const porClave = useMemo(() => Object.fromEntries((informe?.columnas ?? []).map((c) => [c.clave, c])), [informe]);
    const contextoPlan = informe && filtros && informe.linea_del_mercado
        ? { pais: filtros.pais, linea: informe.linea_del_mercado, tipo_venta: filtros.tipo_venta, ano: informe.ano + 1 }
        : null;
    const operaciones = (contextoPlan && planes[claveDePlan(contextoPlan)]?.operaciones) || [];
    const guardado = contextoPlan ? guardados[claveDePlan(contextoPlan)] : undefined;
    usePublicarContexto(contextoPlan, filtros?.mercado ?? null, filtros?.escenario ?? null);
    const fijados = filtros?.mercado ? mesesFijados(operaciones, filtros.mercado) : new Set<number>();
    const pendientes = filtros?.mercado ? mesesTocados(sinGuardar(operaciones, guardado), filtros.mercado) : new Set<number>();

    const recalcularPlan = async (contexto: NonNullable<typeof contextoPlan>, ops: Operacion[]) => {
        if (!filtros) return;
        const nuevos = { ...planes, [claveDePlan(contexto)]: { contexto, operaciones: ops } };
        if (await consultar(filtros, nuevos)) setPlanes(nuevos);
    };

    const editar = async (mes: number, valor: number | null) => {
        if (!filtros?.mercado || !contextoPlan) return;
        const op: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: filtros.mercado, valores: { [mes]: valor } };
        await recalcularPlan(contextoPlan, [...operaciones, op]);
    };

    const guardarPlanes = async () => {
        try {
            await guardar();
        } catch (e) {
            setError((e as Error).message);
        }
    };

    const cambiar = (cambios: Partial<Filtros>) => confirmar(() => setFiltros((f) => f && { ...f, ...cambios }));

    const columnaDe = (letra: string): ColumnaSoMovil | undefined => {
        const clave = informe && claveDeColumna(letra, informe.revision_visible);
        return clave ? porClave[clave] : undefined;
    };
    const historicas = (informe?.columnas ?? []).filter((c) => c.historica);

    const filtrosEnCelda = (id: string): ReactNode => {
        if (!contextos || !filtros || !informe) return undefined;
        switch (id) {
            case 'B17':
                return (
                    <>
                        {`MERCADO POSICIÓN UN ${moneda(filtros.pais)} - `}
                        <Lista testId="somovil-escenario" etiqueta="Escenario" valor={filtros.escenario} opciones={ESCENARIOS}
                            onCambiar={(v) => cambiar({ escenario: v as Escenario })} />
                    </>
                );
            case 'D18':
                return <Lista testId="somovil-pais" etiqueta="País" valor={filtros.pais} opciones={contextos.paises}
                    onCambiar={(v) => cambiar({ pais: v, mercado: null })} />;
            case 'M18':
                return (
                    <>
                        <Lista testId="somovil-linea" etiqueta="Línea" valor={filtros.linea ?? TODOS} opciones={contextos.lineas}
                            todos="(Todas)" onCambiar={(v) => cambiar({ linea: v || null, mercado: null })} />
                        {' › '}
                        <Lista testId="somovil-mercado" etiqueta="Mercado" valor={filtros.mercado ?? TODOS} opciones={informe.mercados}
                            todos="(Todos)" onCambiar={(v) => cambiar({ mercado: v || null })} />
                    </>
                );
            case 'AR18':
                return <Lista testId="somovil-tipo-venta" etiqueta="Tipo venta" valor={filtros.tipo_venta} opciones={contextos.tipos_venta}
                    onCambiar={(v) => cambiar({ tipo_venta: v })} />;
            default:
                return undefined;
        }
    };

    const contenido = (letra: string, fila: number): ReactNode => {
        const id = `${letra}${fila}`;
        const propio = filtrosEnCelda(id);
        if (propio !== undefined) return propio;
        const columna = columnaDe(letra);
        if (columna && (fila === 21 || fila === 22)) return fila === 21 ? columna.titulo : columna.subtitulo;
        const filaInforme = FILA_DE_EXCEL[fila];
        if (columna && filaInforme && informe) return textoCelda(columna, filaInforme, celda(columna, filaInforme, porClave));
        const trimestre = RITMO_DE_EXCEL[fila];
        if (trimestre !== undefined) {
            if (letra === 'M') return formatoRitmo(promedioSinAtipicos(historicas.map((c) => ritmos(c, porClave)[trimestre]))?.promedio ?? null);
            if (columna?.tipo === 'cifra') return formatoRitmo(ritmos(columna, porClave)[trimestre]);
        }
        return CELDAS[id]?.[1] ?? '';
    };

    const testIdDe = (letra: string, fila: number): string | undefined => {
        const columna = columnaDe(letra);
        if (columna && FILA_DE_EXCEL[fila]) return `somovil-${columna.clave}-${FILA_DE_EXCEL[fila].clave}`;
        if (letra === 'M' && RITMO_DE_EXCEL[fila] !== undefined) return `somovil-ritmo-t${RITMO_DE_EXCEL[fila] + 1}-prom`;
        return undefined;
    };

    const dibujarFila = (fila: number, alto: string, cubiertas: Set<string>) => {
        const filaInforme = FILA_DE_EXCEL[fila];
        const trimestre = RITMO_DE_EXCEL[fila];
        const testId = filaInforme ? `somovil-fila-${filaInforme.clave}` : trimestre !== undefined ? `somovil-ritmo-t${trimestre + 1}` : undefined;
        return (
            <tr key={fila} data-testid={testId} className={alto}>
                {COLUMNAS.map(([letra]) => {
                    const id = `${letra}${fila}`;
                    if (cubiertas.has(id)) return null;
                    const columna = columnaDe(letra);
                    const numerica = (columna !== undefined && (filaInforme !== undefined || trimestre !== undefined))
                        || (letra === 'M' && trimestre !== undefined);
                    const estilo = `${CELDA} ${ESTILOS[CELDAS[id]?.[0] ?? 0]}`;
                    const clase = numerica ? aLaDerecha(estilo) : estilo;
                    if (columna?.editable && filaInforme?.tipo === 'mes' && informe) {
                        const mes = filaInforme.meses[0] + 1;
                        const base = pendientes.has(mes) ? clase.replace(/\bbg-\S+/g, '') : clase;
                        return (
                            <Celda key={letra} testId={testIdDe(letra, fila)!} variable="mercado" editable base={base}
                                valor={celda(columna, filaInforme, porClave)}
                                titulo={`${filaInforme.etiqueta} ${columna.subtitulo}${pendientes.has(mes) ? ' · sin guardar' : fijados.has(mes) ? ' · fijado' : ''}`}
                                clase={pendientes.has(mes) ? PENDIENTE : ''} onCambiar={(v) => void editar(mes, v)} />
                        );
                    }
                    const [ancho, altoCombinado] = COMBINADAS[id] ?? [1, 1];
                    return (
                        <td key={letra} data-testid={testIdDe(letra, fila)} colSpan={ancho > 1 ? ancho : undefined}
                            rowSpan={altoCombinado > 1 ? altoCombinado : undefined} className={clase}>
                            {contenido(letra, fila)}
                        </td>
                    );
                })}
            </tr>
        );
    };

    const cubiertas = new Set<string>();
    const letras = COLUMNAS.map(([l]) => l);
    for (const [origen, [ancho, alto]] of Object.entries(COMBINADAS)) {
        const letra = origen.match(/^[A-Z]+/)![0];
        const fila = Number(origen.slice(letra.length));
        const filas = FILAS.map(([f]) => f);
        for (const f of filas.slice(filas.indexOf(fila), filas.indexOf(fila) + alto)) {
            for (const l of letras.slice(letras.indexOf(letra), letras.indexOf(letra) + ancho)) {
                if (`${l}${f}` !== origen) cubiertas.add(`${l}${f}`);
            }
        }
    }
    const grupo = (desde: number, hasta: number) => FILAS.filter(([f]) => f >= desde && f <= hasta).map(([f, alto]) => dibujarFila(f, alto, cubiertas));

    return (
        <div className="space-y-3 p-4">
            {error && (
                <div role="alert" data-testid="somovil-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="somovil-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            {informe && (
                <>
                    <section data-testid="planeacion-somovil-proyeccion" className="flex flex-wrap items-center gap-3 text-sm text-gray">
                        <BotonesGuardado prefijo="somovil" cambios={cambios} guardando={guardando}
                            puedeDeshacer={cambios > 0} onGuardar={() => void guardarPlanes()} onDeshacer={descartar} />
                        <span data-testid="somovil-estado-edicion">
                            {informe.editable
                                ? `${fijados.size} mes(es) fijado(s) en ${filtros?.mercado}; borre una cifra para volver al forecast.`
                                : 'Filtre un mercado para planear.'}
                        </span>
                        <span className="ml-auto">Real hasta el mes {informe.mes_corte} de {informe.ano} · datos sintéticos</span>
                    </section>
                    <section ref={informeRef} data-testid="planeacion-somovil-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando}
                        className="overflow-x-auto bg-white">
                        <table className={`table-fixed border-collapse ${ANCHO_TABLA}`}>
                            <colgroup>{COLUMNAS.map(([letra, ancho]) => <col key={letra} className={ancho} />)}</colgroup>
                            <tbody data-testid="planeacion-somovil-filtros">{grupo(17, 20)}</tbody>
                            <tbody>{grupo(21, 50)}</tbody>
                            <tbody data-testid="planeacion-somovil-ritmos">{grupo(51, 68)}</tbody>
                        </table>
                    </section>
                </>
            )}
            {aviso}
        </div>
    );
}
