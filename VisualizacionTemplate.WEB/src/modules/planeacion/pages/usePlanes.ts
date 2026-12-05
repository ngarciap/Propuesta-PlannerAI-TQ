import { createContext, useContext, useState, type Dispatch, type SetStateAction } from 'react';
import type { Contexto, PlanDeContexto } from '../types/planeacion.types';

export type Planes = Record<string, PlanDeContexto>;
export type EstadoPlanes = [Planes, Dispatch<SetStateAction<Planes>>];

export const PlanesContext = createContext<EstadoPlanes | null>(null);

export const claveDePlan = (c: Contexto) => `${c.pais}|${c.linea}|${c.tipo_venta}|${c.ano}`;

export function usePlanes(): EstadoPlanes {
    const compartido = useContext(PlanesContext);
    // Sin proveedor (una página montada sola, como en sus pruebas) el plan vive en la página.
    const local = useState<Planes>({});
    return compartido ?? local;
}
