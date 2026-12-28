import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import { ESCENARIOS, type Contextos, type Escenario, type FijarCeldas, type Operacion, type PlanDeContexto } from '../types/planeacion.types';
import { Lista } from './Lista';
import type { VariableSoMovil } from './TablaSoMovil';
import { usePublicarContexto } from './useAsistente';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { claveDePlan, sinGuardar, usePlanes, type Planes } from './usePlanes';

export interface Filtros {
    escenario: Escenario;
    pais: string;
    tipo_venta: string;
    linea: string | null;
    mercado: string | null;
    marca: string | null;
}

interface Informe {
    ano: number;
    linea_del_mercado: string | null;
    mercados: string[];
    marcas: string[];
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

export function useInformeEditable<T extends Informe>(
    pedir: (solicitud: Filtros & { planes: PlanDeContexto[] }) => Promise<T>, prefijo: string,
) {
    const { planes, setPlanes, guardados, cambios, guardando, guardar, descartar, escenario, setEscenario } = usePlanes();
    const { confirmar, aviso } = useConfirmarSinGuardar(cambios, descartar);
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const [seleccion, setSeleccion] = useState<Omit<Filtros, 'escenario'> | null>(null);
    const filtros = useMemo<Filtros | null>(() => seleccion && { ...seleccion, escenario }, [seleccion, escenario]);
    const [informe, setInforme] = useState<T | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const planesActuales = useRef(planes);
    planesActuales.current = planes;
    const consultados = useRef<Planes | null>(null);

    const consultar = useCallback(async (f: Filtros, p: Planes) => {
        const id = ++ultimaSolicitud.current;
        consultados.current = p;
        setCargando(true);
        try {
            const nuevo = await pedir({ ...f, planes: Object.values(p) });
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
    }, [pedir]);

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                const tipoVenta = c.tipos_venta.includes('Comercial') ? 'Comercial' : c.tipos_venta[0];
                setSeleccion({ pais: c.paises[0], tipo_venta: tipoVenta, linea: c.lineas[0], mercado: null, marca: null });
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, []);

    useEffect(() => {
        if (filtros) void consultar(filtros, planesActuales.current);
    }, [filtros, consultar]);

    useEffect(() => {
        if (filtros && consultados.current !== null && planes !== consultados.current) void consultar(filtros, planes);
    }, [planes, filtros, consultar]);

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

    const cambiar = (cambios: Partial<Omit<Filtros, 'escenario'>>) => confirmar(() => setSeleccion((f) => f && { ...f, ...cambios }));

    const estadoEdicion = () => {
        if (!filtros?.mercado || !contextoPlan) return 'Filtre un mercado para planear.';
        const enMercado = `${fijadosDe('mercado').size} mes(es) fijado(s) en ${filtros.mercado}`;
        return filtros.marca
            ? `${enMercado} y ${fijadosDe('evacuacion').size + fijadosDe('participacion').size} en ${filtros.marca}; borre una cifra para volver al forecast.`
            : `${enMercado}; borre una cifra para volver al forecast. Elija una marca para planear su evacuación o su participación.`;
    };

    const lista = (campo: string, etiqueta: string, valor: string | null, opciones: readonly string[], onCambiar: (v: string) => void, todos?: string) => (
        <Lista testId={`${prefijo}-${campo}`} etiqueta={etiqueta} valor={valor} opciones={opciones} todos={todos} onCambiar={onCambiar} />
    );
    const listas = contextos && filtros && informe ? {
        escenario: lista('escenario', 'Escenario', filtros.escenario, ESCENARIOS, (v) => confirmar(() => setEscenario(v as Escenario))),
        pais: lista('pais', 'País', filtros.pais, contextos.paises, (v) => cambiar({ pais: v, mercado: null, marca: null })),
        linea: lista('linea', 'Línea', filtros.linea, contextos.lineas, (v) => cambiar({ linea: v || null, mercado: null, marca: null }), '(Todas)'),
        mercado: lista('mercado', 'Mercado', filtros.mercado, informe.mercados, (v) => cambiar({ mercado: v || null, marca: null }), '(Todos)'),
        marca: lista('marca', 'Marca', filtros.marca, informe.marcas, (v) => cambiar({ marca: v || null }), '(Todas)'),
        tipoVenta: lista('tipo-venta', 'Tipo venta', filtros.tipo_venta, contextos.tipos_venta, (v) => cambiar({ tipo_venta: v })),
    } : null;

    return {
        listas, filtros, informe, cargando, error, setError, estadoEdicion: estadoEdicion(), editar, fijadosDe, pendientesDe,
        cambios, guardando, guardar: guardarPlanes, descartar, aviso,
    };
}
