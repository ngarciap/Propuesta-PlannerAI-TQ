import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, Contexto, Contextos, Operacion, Propuesta } from '../types/planeacion.types';
import { claveDePlan as clave, puedeDeshacer as hayParaDeshacer, sinGuardar, usePlanes } from './usePlanes';

export type EstadoPropuesta = 'pendiente' | 'invalida' | 'aplicada' | 'rechazada' | 'revertida';

export interface PropuestaEnCurso {
    id: number;
    propuesta: Propuesta;
    estado: EstadoPropuesta;
    version: number;
}

const SIN_OPERACIONES: Operacion[] = [];

export function usePlaneacion() {
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const [contexto, setContexto] = useState<Contexto | null>(null);
    const { planes, setPlanes, guardados, cambios, guardando, guardar } = usePlanes();
    const [bloque, setBloque] = useState<Bloque | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [propuestas, setPropuestas] = useState<PropuestaEnCurso[]>([]);
    const siguienteId = useRef(1);
    const ultimaSolicitud = useRef(0);
    const planesActuales = useRef(planes);
    planesActuales.current = planes;

    const operaciones = useMemo(() => (contexto && planes[clave(contexto)]?.operaciones) || SIN_OPERACIONES, [contexto, planes]);
    const guardado = contexto ? guardados[clave(contexto)] : undefined;
    const pendientes = useMemo(() => sinGuardar(operaciones, guardado), [operaciones, guardado]);
    const puedeDeshacer = hayParaDeshacer(operaciones, guardado);

    const recalcular = useCallback(async (ctx: Contexto, ops: Operacion[]) => {
        const id = ++ultimaSolicitud.current;
        setCargando(true);
        try {
            const nuevo = await planeacionService.calcular(ctx, ops);
            if (id !== ultimaSolicitud.current) return true;
            setBloque(nuevo);
            setPlanes((p) => ({ ...p, [clave(ctx)]: { contexto: ctx, operaciones: ops } }));
            setError(null);
            return true;
        } catch (e) {
            if (id === ultimaSolicitud.current) setError((e as Error).message);
            return false;
        } finally {
            if (id === ultimaSolicitud.current) setCargando(false);
        }
    }, [setPlanes]);

    const cambiarContexto = useCallback((ctx: Contexto) => {
        setContexto(ctx);
        void recalcular(ctx, planes[clave(ctx)]?.operaciones ?? []);
    }, [planes, recalcular]);

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                const inicial = { pais: c.paises[0], linea: c.lineas[0], tipo_venta: c.tipos_venta[0], ano: c.anos[c.anos.length - 1] };
                setContexto(inicial);
                void recalcular(inicial, planesActuales.current[clave(inicial)]?.operaciones ?? []);
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, [recalcular]);

    const aplicar = useCallback((nuevas: Operacion[]) => {
        if (!contexto) return Promise.resolve(false);
        return recalcular(contexto, [...operaciones, ...nuevas]);
    }, [contexto, operaciones, recalcular]);

    const deshacer = useCallback(() => {
        if (contexto && puedeDeshacer) void recalcular(contexto, operaciones.slice(0, -1));
    }, [contexto, operaciones, puedeDeshacer, recalcular]);

    const guardarPlanes = useCallback(async () => {
        try {
            await guardar();
        } catch (e) {
            setError((e as Error).message);
        }
    }, [guardar]);

    const recibirPropuesta = useCallback((propuesta: Propuesta) => {
        const nueva: PropuestaEnCurso = {
            id: siguienteId.current++, propuesta, version: operaciones.length,
            estado: propuesta.simulacion.valida ? 'pendiente' : 'invalida',
        };
        setPropuestas((p) => [nueva, ...p]);
        return nueva.id;
    }, [operaciones.length]);

    const cambiarEstado = (id: number, estado: EstadoPropuesta, cambios: Partial<PropuestaEnCurso> = {}) =>
        setPropuestas((p) => p.map((x) => (x.id === id ? { ...x, ...cambios, estado } : x)));

    const aprobar = useCallback(async (id: number) => {
        const item = propuestas.find((p) => p.id === id);
        if (!item || !contexto) return;
        if (item.version !== operaciones.length) {
            const simulacion = await planeacionService.simular(contexto, operaciones, item.propuesta.operaciones);
            cambiarEstado(id, simulacion.valida ? 'pendiente' : 'invalida', {
                version: operaciones.length, propuesta: { ...item.propuesta, simulacion },
            });
            setError('El plan cambió desde que se simuló la propuesta: revise el impacto actualizado antes de aprobar.');
            return;
        }
        if (await aplicar(item.propuesta.operaciones)) cambiarEstado(id, 'aplicada');
    }, [propuestas, contexto, operaciones, aplicar]);

    const rechazar = useCallback((id: number) => cambiarEstado(id, 'rechazada'), []);

    const revertir = useCallback(async (id: number) => {
        const item = propuestas.find((p) => p.id === id);
        if (!item || !contexto) return;
        const suyas = new Set(item.propuesta.operaciones);
        if (await recalcular(contexto, operaciones.filter((op) => !suyas.has(op)))) cambiarEstado(id, 'revertida');
    }, [propuestas, contexto, operaciones, recalcular]);

    return {
        contextos, contexto, cambiarContexto, bloque, operaciones, cargando, error, setError,
        aplicar, deshacer, puedeDeshacer, pendientes, cambios, guardando, guardar: guardarPlanes, propuestas, recibirPropuesta, aprobar, rechazar, revertir,
    };
}
