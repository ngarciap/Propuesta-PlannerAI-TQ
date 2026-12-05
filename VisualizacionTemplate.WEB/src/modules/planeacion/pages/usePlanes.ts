import { createContext, useCallback, useContext, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Contexto, Operacion, PlanDeContexto, PlanGuardado } from '../types/planeacion.types';

export type Planes = Record<string, PlanDeContexto>;
export type Guardados = Record<string, PlanGuardado>;

export interface EstadoPlanes {
    planes: Planes;
    setPlanes: Dispatch<SetStateAction<Planes>>;
    guardados: Guardados;
    listo: boolean;
    cargar: (lista: PlanGuardado[]) => void;
    cambios: number;
    guardando: boolean;
    guardar: () => Promise<void>;
}

export const PlanesContext = createContext<EstadoPlanes | null>(null);

export const claveDePlan = (c: Contexto) => `${c.pais}|${c.linea}|${c.tipo_venta}|${c.ano}`;

// Una operación está guardada si es el mismo objeto que se cargó o se envió al guardar: así una cifra repetida sigue pendiente.
export function sinGuardar(operaciones: Operacion[], guardado?: PlanGuardado): Operacion[] {
    const guardadas = new Set(guardado?.operaciones);
    return operaciones.filter((op) => !guardadas.has(op));
}

function cambiosDe(operaciones: Operacion[], guardado?: PlanGuardado): number {
    const actuales = new Set(operaciones);
    return sinGuardar(operaciones, guardado).length + (guardado?.operaciones.filter((op) => !actuales.has(op)).length ?? 0);
}

export function cambiosSinGuardar(planes: Planes, guardados: Guardados): number {
    const claves = new Set([...Object.keys(planes), ...Object.keys(guardados)]);
    return [...claves].reduce((total, clave) => total + cambiosDe(planes[clave]?.operaciones ?? [], guardados[clave]), 0);
}

export function puedeDeshacer(operaciones: Operacion[], guardado?: PlanGuardado): boolean {
    return operaciones.length > 0 && sinGuardar(operaciones.slice(-1), guardado).length > 0;
}

export function useEstadoPlanes(): EstadoPlanes {
    const [planes, setPlanes] = useState<Planes>({});
    const [guardados, setGuardados] = useState<Guardados>({});
    const [guardando, setGuardando] = useState(false);
    const actuales = useRef({ planes, guardados });
    actuales.current = { planes, guardados };

    const cargar = useCallback((lista: PlanGuardado[]) => {
        const porClave = Object.fromEntries(lista.map((p) => [claveDePlan(p.contexto), p]));
        setGuardados(porClave);
        const guardadosComoPlanes = Object.fromEntries(Object.entries(porClave).map(([clave, p]) => [clave, { contexto: p.contexto, operaciones: p.operaciones }]));
        setPlanes((actuales) => ({ ...guardadosComoPlanes, ...actuales }));
    }, []);

    const guardar = useCallback(async () => {
        const { planes: p, guardados: g } = actuales.current;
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
    return { planes, setPlanes, guardados, listo: true, cargar, cambios, guardando, guardar };
}

export function usePlanes(): EstadoPlanes {
    const compartido = useContext(PlanesContext);
    // Sin proveedor (una página montada sola, como en sus pruebas) el plan vive en la página.
    const local = useEstadoPlanes();
    return compartido ?? local;
}
