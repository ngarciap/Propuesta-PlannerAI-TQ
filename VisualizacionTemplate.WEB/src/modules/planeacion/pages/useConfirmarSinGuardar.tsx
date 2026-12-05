import { useState } from 'react';
import { AvisoSinGuardar } from './SinGuardar';

export function useConfirmarSinGuardar(cambios: number, descartar: () => void) {
    const [accion, setAccion] = useState<(() => void) | null>(null);

    const confirmar = (siguiente: () => void) => (cambios ? setAccion(() => siguiente) : siguiente());
    const descartarYSeguir = () => {
        descartar();
        accion?.();
        setAccion(null);
    };
    const aviso = <AvisoSinGuardar abierto={accion !== null} onSeguir={() => setAccion(null)} onDescartar={descartarYSeguir} />;
    return { confirmar, aviso };
}
