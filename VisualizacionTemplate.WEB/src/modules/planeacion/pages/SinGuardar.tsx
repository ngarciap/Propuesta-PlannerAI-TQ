import { useBlocker } from 'react-router-dom';
import { Modal } from '../../../components/Common/Modal';
import { pierdeCambios, usePlanes } from './usePlanes';

interface AvisoProps {
    abierto: boolean;
    onSeguir: () => void;
    onDescartar: () => void;
}

export function AvisoSinGuardar({ abierto, onSeguir, onDescartar }: AvisoProps) {
    return (
        <Modal isOpen={abierto} title="Cambios sin guardar" onClose={onSeguir} onConfirm={onDescartar}
            confirmText="Continuar sin guardar" cancelText="Seguir editando" variant="danger" testId="sin-guardar">
            Si no guarda, lo que hizo en esta pantalla se perderá.
        </Modal>
    );
}

export function AvisoAlSalir() {
    const { cambios, descartar } = usePlanes();
    const bloqueo = useBlocker(({ currentLocation, nextLocation }) => cambios > 0
        && pierdeCambios(currentLocation.pathname, nextLocation.pathname));
    const salir = () => {
        descartar();
        bloqueo.proceed?.();
    };
    return <AvisoSinGuardar abierto={bloqueo.state === 'blocked'} onSeguir={() => bloqueo.reset?.()} onDescartar={salir} />;
}
