import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import { planeacionService } from '../services/PlaneacionService';
import { columnasDeParticipacion, moneda } from '../services/soMovil';
import type { Contextos, Escenario, FijarCeldas, Operacion, SoMovil } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { usePublicarContexto } from './useAsistente';
import { TablaSoMovil, type VariableSoMovil } from './TablaSoMovil';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { claveDePlan, sinGuardar, usePlanes, type Planes } from './usePlanes';

const ESCENARIOS: Escenario[] = ['PPTO', '1RA. REV.', '2DA. REV.', '3RA. REV.', '4TA. REV.'];
const TODOS = '';
const LISTA = 'bg-transparent font-normal outline-none cursor-pointer';

interface Filtros {
    escenario: Escenario;
    pais: string;
    tipo_venta: string;
    linea: string | null;
    mercado: string | null;
    marca: string | null;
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

// En el motor manda la última digitada de las dos: fijar una libera la otra en ese mes.
const LIBERA_A: Partial<Record<VariableSoMovil, VariableSoMovil>> = { evacuacion: 'participacion', participacion: 'evacuacion' };

function mesesDe(operaciones: Operacion[], variable: VariableSoMovil, entidad: string | null, conLiberados: boolean): Set<number> {
    const meses = new Set<number>();
    const suyas = operaciones.filter((op): op is FijarCeldas => op.tipo === 'fijar_celdas' && op.entidad === entidad);
    for (const op of suyas) {
        for (const [mes, valor] of Object.entries(op.valores)) {
            if (op.variable === variable) {
                if (valor !== null || conLiberados) meses.add(Number(mes)); else meses.delete(Number(mes));
            } else if (op.variable === LIBERA_A[variable] && valor !== null) meses.delete(Number(mes));
        }
    }
    return meses;
}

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
                setFiltros({ escenario: 'PPTO', pais: c.paises[0], tipo_venta: tipoVenta, linea: c.lineas[0], mercado: null, marca: null });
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

    const participacion = useMemo(() => (informe ? columnasDeParticipacion(informe.evacuacion, informe.columnas) : []), [informe]);
    const contextoPlan = informe && filtros && informe.linea_del_mercado
        ? { pais: filtros.pais, linea: informe.linea_del_mercado, tipo_venta: filtros.tipo_venta, ano: informe.ano + 1 }
        : null;
    const operaciones = (contextoPlan && planes[claveDePlan(contextoPlan)]?.operaciones) || [];
    const guardado = contextoPlan ? guardados[claveDePlan(contextoPlan)] : undefined;
    usePublicarContexto(contextoPlan, filtros?.mercado ?? null, filtros?.escenario ?? null);
    const nuevas = sinGuardar(operaciones, guardado);
    const entidadDe = (variable: VariableSoMovil) => (variable === 'mercado' ? filtros?.mercado : filtros?.marca) ?? null;
    const fijadosDe = (variable: VariableSoMovil) => mesesDe(operaciones, variable, entidadDe(variable), false);
    const pendientesDe = (variable: VariableSoMovil) => mesesDe(nuevas, variable, entidadDe(variable), true);

    const recalcularPlan = async (contexto: NonNullable<typeof contextoPlan>, ops: Operacion[]) => {
        if (!filtros) return;
        const nuevos = { ...planes, [claveDePlan(contexto)]: { contexto, operaciones: ops } };
        if (await consultar(filtros, nuevos)) setPlanes(nuevos);
    };

    const editar = async (variable: VariableSoMovil, mes: number, valor: number | null) => {
        const entidad = entidadDe(variable);
        if (!entidad || !contextoPlan || (valor === null && !fijadosDe(variable).has(mes))) return;
        const op: Operacion = { tipo: 'fijar_celdas', variable, entidad, valores: { [mes]: valor } };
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

    const lista = (campo: string, etiqueta: string, valor: string | null, opciones: string[], onCambiar: (v: string) => void, todos?: string) => (
        <Lista testId={`somovil-${campo}`} etiqueta={etiqueta} valor={valor ?? TODOS} opciones={opciones} todos={todos} onCambiar={onCambiar} />
    );
    const encabezadoConFiltros = (f: Filtros, c: Contextos, i: SoMovil): Record<string, ReactNode> => ({
        B17: (
            <>
                {`MERCADO POSICIÓN UN ${moneda(f.pais)} - `}
                {lista('escenario', 'Escenario', f.escenario, ESCENARIOS, (v) => cambiar({ escenario: v as Escenario }))}
            </>
        ),
        D18: lista('pais', 'País', f.pais, c.paises, (v) => cambiar({ pais: v, mercado: null, marca: null })),
        M18: (
            <>
                {lista('linea', 'Línea', f.linea, c.lineas, (v) => cambiar({ linea: v || null, mercado: null, marca: null }), '(Todas)')}
                {' › '}
                {lista('mercado', 'Mercado', f.mercado, i.mercados, (v) => cambiar({ mercado: v || null, marca: null }), '(Todos)')}
            </>
        ),
        M19: lista('marca', 'Marca', f.marca, i.marcas, (v) => cambiar({ marca: v || null }), '(Todas)'),
        AR18: lista('tipo-venta', 'Tipo venta', f.tipo_venta, c.tipos_venta, (v) => cambiar({ tipo_venta: v })),
    });
    const encabezadoDeLectura = (titulo: string, f: Filtros): Record<string, ReactNode> => ({
        B17: `${titulo} - ${f.escenario}`, D18: f.pais, M18: `${f.linea ?? '(Todas)'} › ${f.mercado ?? '(Todos)'}`,
        M19: f.marca ?? '(Todas)', AR18: f.tipo_venta,
    });

    const estadoEdicion = () => {
        if (!filtros?.mercado || !informe?.editable) return 'Filtre un mercado para planear.';
        const enMercado = `${fijadosDe('mercado').size} mes(es) fijado(s) en ${filtros.mercado}`;
        return filtros.marca
            ? `${enMercado} y ${fijadosDe('evacuacion').size + fijadosDe('participacion').size} en ${filtros.marca}; borre una cifra para volver al forecast.`
            : `${enMercado}; borre una cifra para volver al forecast. Elija una marca para planear su evacuación o su participación.`;
    };

    const tabla = (variable: VariableSoMovil, columnas: SoMovil['columnas'], encabezado: Record<string, ReactNode>, i: SoMovil) => (
        <TablaSoMovil variable={variable} columnas={columnas} revision={i.revision_visible} encabezado={encabezado}
            fijados={fijadosDe(variable)} pendientes={pendientesDe(variable)} onEditar={(mes, valor) => void editar(variable, mes, valor)} />
    );

    return (
        <div className="space-y-3 p-4">
            {error && (
                <div role="alert" data-testid="somovil-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="somovil-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            {informe && filtros && contextos && (
                <>
                    <section data-testid="planeacion-somovil-proyeccion" className="flex flex-wrap items-center gap-3 text-sm text-gray">
                        <BotonesGuardado prefijo="somovil" cambios={cambios} guardando={guardando}
                            puedeDeshacer={cambios > 0} onGuardar={() => void guardarPlanes()} onDeshacer={descartar} />
                        <span data-testid="somovil-estado-edicion">
                            {estadoEdicion()}
                        </span>
                        <span className="ml-auto">Real hasta el mes {informe.mes_corte} de {informe.ano} · datos sintéticos</span>
                    </section>
                    <section ref={informeRef} data-testid="planeacion-somovil-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando}
                        className="space-y-6 overflow-x-auto bg-white">
                        {tabla('mercado', informe.columnas, encabezadoConFiltros(filtros, contextos, informe), informe)}
                        {tabla('evacuacion', informe.evacuacion, encabezadoDeLectura(`EVACUACIÓN POSICIÓN UN ${moneda(filtros.pais)}`, filtros), informe)}
                        {tabla('participacion', participacion, encabezadoDeLectura('PARTICIPACIÓN % (EVACUACIÓN ÷ MERCADO)', filtros), informe)}
                    </section>
                </>
            )}
            {aviso}
        </div>
    );
}
