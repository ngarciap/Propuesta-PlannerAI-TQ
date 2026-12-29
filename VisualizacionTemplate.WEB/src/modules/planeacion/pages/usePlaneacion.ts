import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, Contexto, Contextos, Operacion } from '../types/planeacion.types';
import { usePublicarContexto } from './useAsistente';
import { alElegir, claveDePlan as clave, errorPorMesCerrado, sinGuardar, usePlanes, type Seleccion } from './usePlanes';

const SIN_OPERACIONES: Operacion[] = [];

export function usePlaneacion() {
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const { planes, setPlanes, guardados, cambios, guardando, guardar, descartar, seleccion, setSeleccion, ano, setAno } = usePlanes();
    const contexto = useMemo<Contexto | null>(() => {
        if (!contextos || !seleccion || ano === null) return null;
        const { pais, tipo_venta, mercado } = seleccion;
        const linea = seleccion.linea ?? contextos.mercados.find((m) => m.pais === pais && m.nombre === mercado)?.linea;
        return linea ? { pais, linea, tipo_venta, ano } : null;
    }, [contextos, seleccion, ano]);
    const [bloque, setBloque] = useState<Bloque | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const calculado = useRef<{ contexto: Contexto; operaciones: Operacion[] } | null>(null);

    const operaciones = useMemo(() => (contexto && planes[clave(contexto)]?.operaciones) || SIN_OPERACIONES, [contexto, planes]);
    const guardado = contexto ? guardados[clave(contexto)] : undefined;
    const pendientes = useMemo(() => sinGuardar(operaciones, guardado), [operaciones, guardado]);

    usePublicarContexto(contexto, { mercado: seleccion?.mercado ?? null, escenario: null, ruta: '/planeacion', cargada: contexto && seleccion });

    const recalcular = useCallback(async (ctx: Contexto, ops: Operacion[], nuevas = SIN_OPERACIONES) => {
        const id = ++ultimaSolicitud.current;
        calculado.current = { contexto: ctx, operaciones: ops };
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

    const cambiarFiltro = (campo: keyof Seleccion, valor: string) => setSeleccion((f) => f && { ...f, ...alElegir(campo, valor) });

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                setSeleccion((previa) => previa ?? c.inicial);
                setAno((previo) => previo ?? c.anos[c.anos.length - 1]);
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, [setSeleccion, setAno]);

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
        if (!contexto) return;
        const previo = calculado.current;
        if (previo?.operaciones !== operaciones || clave(previo.contexto) !== clave(contexto)) void recalcular(contexto, operaciones);
    }, [contexto, operaciones, recalcular]);

    return {
        contextos, contexto, seleccion, cambiarFiltro, ano, cambiarAno: setAno, bloque, operaciones, cargando, error, setError,
        aplicar, deshacer: descartar, pendientes, cambios, guardando, guardar: guardarPlanes,
    };
}
