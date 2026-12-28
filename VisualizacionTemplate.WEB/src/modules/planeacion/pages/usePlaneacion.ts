import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, Contexto, Contextos, Operacion } from '../types/planeacion.types';
import { usePublicarContexto } from './useAsistente';
import { claveDePlan as clave, errorPorMesCerrado, sinGuardar, usePlanes } from './usePlanes';

const SIN_OPERACIONES: Operacion[] = [];

export function usePlaneacion() {
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const [contexto, setContexto] = useState<Contexto | null>(null);
    const { planes, setPlanes, guardados, cambios, guardando, guardar, descartar } = usePlanes();
    const [bloque, setBloque] = useState<Bloque | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const calculadas = useRef<Operacion[] | null>(null);
    const planesActuales = useRef(planes);
    planesActuales.current = planes;

    const operaciones = useMemo(() => (contexto && planes[clave(contexto)]?.operaciones) || SIN_OPERACIONES, [contexto, planes]);
    const guardado = contexto ? guardados[clave(contexto)] : undefined;
    const pendientes = useMemo(() => sinGuardar(operaciones, guardado), [operaciones, guardado]);

    usePublicarContexto(contexto);

    const recalcular = useCallback(async (ctx: Contexto, ops: Operacion[], nuevas = SIN_OPERACIONES) => {
        const id = ++ultimaSolicitud.current;
        calculadas.current = ops;
        setCargando(true);
        try {
            const nuevo = await planeacionService.calcular(ctx, ops);
            if (id !== ultimaSolicitud.current) return true;
            setBloque(nuevo);
            const cerrado = errorPorMesCerrado(nuevas, ctx.ano, (mes) => nuevo.cerrados[mes - 1]);
            if (cerrado) {
                setError(cerrado);
                return false;
            }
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
        return recalcular(contexto, [...operaciones, ...nuevas], nuevas);
    }, [contexto, operaciones, recalcular]);

    const guardarPlanes = useCallback(async () => {
        try {
            await guardar();
        } catch (e) {
            setError((e as Error).message);
        }
    }, [guardar]);

    useEffect(() => {
        if (contexto && calculadas.current !== null && operaciones !== calculadas.current) void recalcular(contexto, operaciones);
    }, [contexto, operaciones, recalcular]);

    return {
        contextos, contexto, cambiarContexto, bloque, operaciones, cargando, error, setError,
        aplicar, deshacer: descartar, pendientes, cambios, guardando, guardar: guardarPlanes,
    };
}
