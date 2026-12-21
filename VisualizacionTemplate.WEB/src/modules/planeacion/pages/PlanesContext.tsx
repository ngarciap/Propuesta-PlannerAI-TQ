import { useEffect, useState, type ReactNode } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import { PlanesContext, useEstadoPlanes, usePlanes } from './usePlanes';

export function PlanesProvider({ children }: { children: ReactNode }) {
    const estado = useEstadoPlanes();
    const [listo, setListo] = useState(false);
    const { cargar, cambios } = estado;

    useEffect(() => {
        // Solo la última carga aplica: dos cargas dejan planes y guardados con objetos distintos y todo figura sin guardar.
        let vigente = true;
        planeacionService.planes()
            .then((lista) => vigente && cargar(lista))
            .catch((e: Error) => console.warn('No se cargaron los planes guardados:', e.message))
            .finally(() => vigente && setListo(true));
        return () => { vigente = false; };
    }, [cargar]);

    useEffect(() => {
        if (!cambios) return;
        const avisar = (e: BeforeUnloadEvent) => e.preventDefault();
        window.addEventListener('beforeunload', avisar);
        return () => window.removeEventListener('beforeunload', avisar);
    }, [cambios]);

    return <PlanesContext.Provider value={{ ...estado, listo }}>{children}</PlanesContext.Provider>;
}

export function ConPlanesCargados({ children }: { children: ReactNode }) {
    const { listo } = usePlanes();
    if (listo) return children;
    return <p data-testid="planes-cargando" className="p-4 text-sm text-gray">Cargando planes guardados…</p>;
}
