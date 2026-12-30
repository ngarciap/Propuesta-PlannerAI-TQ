import { useEffect, useState } from 'react';

interface Consulta<T> {
    datos: T | null;
    error: string | null;
}

export function useConsulta<S, T>(pedir: (solicitud: S) => Promise<T>, solicitud: S | null): Consulta<T> {
    const [consulta, setConsulta] = useState<Consulta<T>>({ datos: null, error: null });
    useEffect(() => {
        if (!solicitud) return;
        let vigente = true;
        pedir(solicitud).then(
            (datos) => { if (vigente) setConsulta({ datos, error: null }); },
            (e: Error) => { if (vigente) setConsulta({ datos: null, error: e.message }); },
        );
        return () => { vigente = false; };
    }, [pedir, solicitud]);
    return consulta;
}
