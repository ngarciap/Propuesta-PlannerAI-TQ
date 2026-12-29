import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Contexto, EspecificacionGrafico, Escenario, OrigenVoz, Propuesta, RespuestaAsistente, TurnoAnterior } from '../types/planeacion.types';
import { claveDePlan, usePlanes } from './usePlanes';

const TURNOS_DE_HISTORIAL = 6;

export type EstadoPropuesta = 'pendiente' | 'invalida' | 'aplicada' | 'rechazada' | 'revertida';

export interface PropuestaEnCurso {
    id: number;
    contexto: Contexto;
    propuesta: Propuesta;
    estado: EstadoPropuesta;
    version: number;
    compacta?: boolean;
}

export interface Pantalla {
    mercado: string | null;
    escenario: Escenario | null;
}

export interface Mensaje {
    autor: 'planner' | 'asistente';
    texto: string;
    respuesta?: RespuestaAsistente;
    propuestaId?: number;
}

export interface EstadoAsistente {
    contexto: Contexto | null;
    publicarContexto: (contexto: Contexto | null, mercado?: string | null, escenario?: Escenario | null) => void;
    mensajes: Mensaje[];
    pensando: boolean;
    enviar: (mensaje: string, voz?: OrigenVoz) => Promise<RespuestaAsistente | null>;
    propuestas: PropuestaEnCurso[];
    aprobar: (id: number) => Promise<void>;
    rechazar: (id: number) => void;
    revertir: (id: number) => void;
    fijados: EspecificacionGrafico[];
    fijar: (grafico: EspecificacionGrafico) => void;
    quitar: (indice: number) => void;
    error: string | null;
    setError: (error: string | null) => void;
}

function historialDe(mensajes: Mensaje[]): TurnoAnterior[] {
    return mensajes.flatMap((m, i) => (m.autor === 'planner' ? [{ mensaje: m.texto, acciones: mensajes[i + 1]?.respuesta?.acciones ?? [] }] : []))
        .slice(-TURNOS_DE_HISTORIAL);
}

export const AsistenteContext = createContext<EstadoAsistente | null>(null);

export function useEstadoAsistente(): EstadoAsistente {
    const { planes, setPlanes } = usePlanes();
    const [contexto, setContexto] = useState<Contexto | null>(null);
    const [pantalla, setPantalla] = useState<Pantalla>({ mercado: null, escenario: null });
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [pensando, setPensando] = useState(false);
    const [propuestas, setPropuestas] = useState<PropuestaEnCurso[]>([]);
    const [fijados, setFijados] = useState<EspecificacionGrafico[]>([]);
    const [error, setError] = useState<string | null>(null);
    const siguienteId = useRef(1);
    const actual = useRef({ planes, contexto, propuestas, pantalla, mensajes });
    actual.current = { planes, contexto, propuestas, pantalla, mensajes };

    const operacionesDe = (ctx: Contexto) => actual.current.planes[claveDePlan(ctx)]?.operaciones ?? [];
    const delPlanVisible = (item: PropuestaEnCurso) => {
        const visible = actual.current.contexto;
        if (visible && claveDePlan(visible) === claveDePlan(item.contexto)) return true;
        setError('Esta propuesta es de otro plan: vuelva a ese filtro para aplicarla o revertirla.');
        return false;
    };
    const cambiarEstado = (id: number, estado: EstadoPropuesta, cambios: Partial<PropuestaEnCurso> = {}) =>
        setPropuestas((p) => p.map((x) => (x.id === id ? { ...x, ...cambios, estado } : x)));

    const publicarContexto = useCallback((ctx: Contexto | null, mercado: string | null = null, escenario: Escenario | null = null) => {
        if (ctx) setContexto((previo) => (previo && claveDePlan(previo) === claveDePlan(ctx) ? previo : ctx));
        setPantalla((previa) => (previa.mercado === mercado && previa.escenario === escenario ? previa : { mercado, escenario }));
    }, []);

    const enviar = useCallback(async (mensaje: string, voz?: OrigenVoz) => {
        const ctx = actual.current.contexto;
        if (!mensaje.trim() || (!ctx && !voz)) return null;
        const historial = historialDe(actual.current.mensajes);
        setMensajes((m) => [...m, { autor: 'planner', texto: mensaje }]);
        setPensando(true);
        try {
            const operaciones = ctx ? operacionesDe(ctx) : [];
            const { pantalla: enPantalla } = actual.current;
            const enCurso = ctx && actual.current.planes[claveDePlan({ ...ctx, ano: ctx.ano - 1 })];
            const respuesta = enPantalla.mercado || enPantalla.escenario || historial.length || voz
                ? await planeacionService.mensaje(ctx, operaciones, mensaje, { ...enPantalla, ...(enCurso?.operaciones.length && { planes: [enCurso] }), ...(historial.length && { historial }), ...(voz && { voz }) })
                : await planeacionService.mensaje(ctx, operaciones, mensaje);
            let propuestaId: number | undefined;
            if (respuesta.propuesta && ctx) {
                propuestaId = siguienteId.current++;
                const valida = respuesta.propuesta.simulacion.valida;
                const visible = actual.current.contexto;
                const inmediata = valida && !!visible && claveDePlan(visible) === claveDePlan(ctx)
                    && operacionesDe(ctx).length === operaciones.length;
                const nueva: PropuestaEnCurso = {
                    id: propuestaId, contexto: ctx, propuesta: respuesta.propuesta, version: operaciones.length,
                    estado: inmediata ? 'aplicada' : valida ? 'pendiente' : 'invalida', compacta: inmediata,
                };
                if (inmediata) {
                    setPlanes((p) => ({ ...p, [claveDePlan(ctx)]: { contexto: ctx, operaciones: [...operaciones, ...respuesta.propuesta!.operaciones] } }));
                }
                setPropuestas((p) => [nueva, ...p]);
            }
            setMensajes((m) => [...m, { autor: 'asistente', texto: respuesta.texto, respuesta, propuestaId }]);
            return respuesta;
        } catch (e) {
            setMensajes((m) => [...m, { autor: 'asistente', texto: `No pude responder: ${(e as Error).message}` }]);
            return null;
        } finally {
            setPensando(false);
        }
    }, [setPlanes]);

    const aprobar = useCallback(async (id: number) => {
        const item = actual.current.propuestas.find((p) => p.id === id);
        if (!item || !delPlanVisible(item)) return;
        const operaciones = operacionesDe(item.contexto);
        if (item.version !== operaciones.length) {
            try {
                const simulacion = await planeacionService.simular(item.contexto, operaciones, item.propuesta.operaciones);
                cambiarEstado(id, simulacion.valida ? 'pendiente' : 'invalida', {
                    version: operaciones.length, propuesta: { ...item.propuesta, simulacion },
                });
                setError('El plan cambió desde que se simuló la propuesta: revise el impacto actualizado antes de aprobar.');
            } catch (e) {
                setError((e as Error).message);
            }
            return;
        }
        setPlanes((p) => ({ ...p, [claveDePlan(item.contexto)]: { contexto: item.contexto, operaciones: [...operaciones, ...item.propuesta.operaciones] } }));
        cambiarEstado(id, 'aplicada');
    }, [setPlanes]);

    const rechazar = useCallback((id: number) => cambiarEstado(id, 'rechazada'), []);

    const revertir = useCallback((id: number) => {
        const item = actual.current.propuestas.find((p) => p.id === id);
        if (!item || !delPlanVisible(item)) return;
        const suyas = new Set(item.propuesta.operaciones);
        const restantes = operacionesDe(item.contexto).filter((op) => !suyas.has(op));
        setPlanes((p) => ({ ...p, [claveDePlan(item.contexto)]: { contexto: item.contexto, operaciones: restantes } }));
        cambiarEstado(id, 'revertida');
    }, [setPlanes]);

    const fijar = useCallback((grafico: EspecificacionGrafico) => setFijados((f) => [...f, grafico]), []);
    const quitar = useCallback((indice: number) => setFijados((f) => f.filter((_, i) => i !== indice)), []);

    return {
        contexto, publicarContexto, mensajes, pensando, enviar, propuestas, aprobar, rechazar, revertir,
        fijados, fijar, quitar, error, setError,
    };
}

export function useAsistente(): EstadoAsistente {
    const compartido = useContext(AsistenteContext);
    const local = useEstadoAsistente();
    return compartido ?? local;
}

export function usePublicarContexto(contexto: Contexto | null, mercado: string | null = null, escenario: Escenario | null = null) {
    const { publicarContexto } = useAsistente();
    useEffect(() => {
        publicarContexto(contexto, mercado, escenario);
    }, [contexto, mercado, escenario, publicarContexto]);
}
