import { createContext, useCallback, useContext, useMemo, useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { EstadoForecast } from '../services/grafica';
import type { Contexto, Contextos, Escenario, Filtros, Operacion, PlanDeContexto, PlanGuardado, Vista } from '../types/planeacion.types';

export type Planes = Record<string, PlanDeContexto>;
export type Guardados = Record<string, PlanGuardado>;

export type Seleccion = Omit<Filtros, 'escenario'>;

const COMPARTEN_PLAN = ['/so-movil', '/grafica', '/planeacion', '/viabilidad'];

export const pierdeCambios = (actual: string, destino: string) =>
    actual !== destino && ![actual, destino].every((ruta) => COMPARTEN_PLAN.includes(ruta));

const LIBERA: Partial<Record<keyof Seleccion, Partial<Seleccion>>> = {
    pais: { mercado: null, marca: null }, linea: { mercado: null, marca: null }, mercado: { marca: null },
};

export const alElegir = (campo: keyof Seleccion, valor: string): Partial<Seleccion> => ({ ...LIBERA[campo], [campo]: valor || null });

export interface Dashboard {
    vista: Vista;
    entidad: string;
}

export type Seccion = 'planeacion-dashboards' | 'planeacion-cuadricula';

export interface EstadoPlanes {
    planes: Planes;
    setPlanes: Dispatch<SetStateAction<Planes>>;
    guardados: Guardados;
    listo: boolean;
    cargar: (lista: PlanGuardado[]) => void;
    cambios: number;
    guardando: boolean;
    guardar: (planes?: Planes) => Promise<void>;
    descartar: () => void;
    descartes: RefObject<number>;
    escenario: Escenario;
    setEscenario: (escenario: Escenario) => void;
    seleccion: Seleccion | null;
    setSeleccion: Dispatch<SetStateAction<Seleccion | null>>;
    ano: number | null;
    setAno: Dispatch<SetStateAction<number | null>>;
    forecast: EstadoForecast;
    setForecast: Dispatch<SetStateAction<EstadoForecast>>;
    dashboard: Dashboard;
    setDashboard: Dispatch<SetStateAction<Dashboard>>;
    enfocar: (seccion: Seccion) => void;
    tomarEnfoque: () => Seccion | null;
}

export const PlanesContext = createContext<EstadoPlanes | null>(null);

export const claveDePlan = (c: Contexto) => `${c.pais}|${c.linea}|${c.tipo_venta}|${c.ano}`;

export function lineaUnica({ mercados }: Contextos, pais: string, mercado: string | null): string | undefined {
    const suyos = mercados.filter((m) => m.pais === pais && m.nombre === mercado);
    return suyos.length === 1 ? suyos[0].linea : undefined;
}

// Una operación está guardada si es el mismo objeto que se cargó o se envió al guardar: así una cifra repetida sigue pendiente.
export function sinGuardar(operaciones: Operacion[], guardado?: PlanGuardado): Operacion[] {
    const guardadas = new Set(guardado?.operaciones);
    return operaciones.filter((op) => !guardadas.has(op));
}

// Solo pasa si el corte avanzó con la pantalla abierta: el servidor ignora la cifra porque ya hay real.
export function errorPorMesCerrado(nuevas: Operacion[], ano: number, cerrado: (mes: number) => boolean): string | null {
    const mes = nuevas.flatMap((op) => (op.tipo === 'fijar_celdas' ? Object.entries(op.valores) : []))
        .find(([m, valor]) => valor !== null && cerrado(Number(m)))?.[0];
    return mes ? `${ano}-${mes.padStart(2, '0')} está cerrado: tiene el real y no se edita.` : null;
}

const pesoDe = (op: Operacion) => (op.tipo === 'fijar_celdas' ? Math.max(1, Object.keys(op.valores).length) : 1);
const contar = (operaciones: Operacion[]) => operaciones.reduce((total, op) => total + pesoDe(op), 0);

function cambiosDe(operaciones: Operacion[], guardado?: PlanGuardado): number {
    const actuales = new Set(operaciones);
    return contar(sinGuardar(operaciones, guardado)) + contar(guardado?.operaciones.filter((op) => !actuales.has(op)) ?? []);
}

export function cambiosSinGuardar(planes: Planes, guardados: Guardados): number {
    const claves = new Set([...Object.keys(planes), ...Object.keys(guardados)]);
    return [...claves].reduce((total, clave) => total + cambiosDe(planes[clave]?.operaciones ?? [], guardados[clave]), 0);
}

const comoPlanes = (guardados: Guardados): Planes =>
    Object.fromEntries(Object.entries(guardados).map(([clave, p]) => [clave, { contexto: p.contexto, operaciones: p.operaciones }]));

export function useEstadoPlanes(): EstadoPlanes {
    const [planes, setPlanes] = useState<Planes>({});
    const [guardados, setGuardados] = useState<Guardados>({});
    const [guardando, setGuardando] = useState(false);
    const [escenario, setEscenario] = useState<Escenario>('PPTO');
    const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
    const [ano, setAno] = useState<number | null>(null);
    const [forecast, setForecast] = useState<EstadoForecast>('oculto');
    const [dashboard, setDashboard] = useState<Dashboard>({ vista: 'plan_vs_forecast', entidad: '' });
    const enfoque = useRef<Seccion | null>(null);
    const enfocar = useCallback((seccion: Seccion) => { enfoque.current = seccion; }, []);
    const tomarEnfoque = useCallback(() => {
        const seccion = enfoque.current;
        enfoque.current = null;
        return seccion;
    }, []);
    const actuales = useRef({ planes, guardados });
    actuales.current = { planes, guardados };

    const cargar = useCallback((lista: PlanGuardado[]) => {
        const porClave = Object.fromEntries(lista.map((p) => [claveDePlan(p.contexto), p]));
        setGuardados(porClave);
        setPlanes((actuales) => ({ ...comoPlanes(porClave), ...actuales }));
    }, []);

    const descartes = useRef(0);
    const descartar = useCallback(() => {
        descartes.current += 1;
        setPlanes(comoPlanes(actuales.current.guardados));
    }, []);

    const guardar = useCallback(async (p = actuales.current.planes) => {
        const g = actuales.current.guardados;
        const enviados = Object.entries(p)
            .filter(([clave, plan]) => cambiosDe(plan.operaciones, g[clave]) > 0)
            .map(([clave, plan]) => ({ contexto: plan.contexto, operaciones: plan.operaciones, version: g[clave]?.version ?? 0 }));
        if (!enviados.length) return;
        setGuardando(true);
        try {
            const respuesta = await planeacionService.guardarPlanes(enviados);
            const versiones = Object.fromEntries(respuesta.map((r) => [claveDePlan(r.contexto), r.version]));
            setGuardados((previos) => ({
                ...previos,
                ...Object.fromEntries(enviados.map((e) => [claveDePlan(e.contexto), { ...e, version: versiones[claveDePlan(e.contexto)] }])),
            }));
        } finally {
            setGuardando(false);
        }
    }, []);

    const cambios = useMemo(() => cambiosSinGuardar(planes, guardados), [planes, guardados]);
    return {
        planes, setPlanes, guardados, listo: true, cargar, cambios, guardando, guardar, descartar, descartes,
        escenario, setEscenario, seleccion, setSeleccion, ano, setAno, forecast, setForecast, dashboard, setDashboard, enfocar, tomarEnfoque,
    };
}

export function usePlanes(): EstadoPlanes {
    const compartido = useContext(PlanesContext);
    // Sin proveedor (una página montada sola, como en sus pruebas) el plan vive en la página.
    const local = useEstadoPlanes();
    return compartido ?? local;
}
