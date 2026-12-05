import { Icon } from '../../../components/Common/Icon';

interface BotonesGuardadoProps {
    prefijo: string;
    cambios: number;
    guardando: boolean;
    puedeDeshacer: boolean;
    onGuardar: () => void;
    onDeshacer: () => void;
}

export function BotonesGuardado({ prefijo, cambios, guardando, puedeDeshacer, onGuardar, onDeshacer }: BotonesGuardadoProps) {
    return (
        <>
            <button type="button" data-testid={`${prefijo}-guardar`} onClick={onGuardar} disabled={!cambios || guardando}
                className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-sm text-white disabled:opacity-40">
                <Icon name="save" size={16} /> {guardando ? 'Guardando…' : `Guardar${cambios ? ` (${cambios})` : ''}`}
            </button>
            <button type="button" data-testid={`${prefijo}-deshacer`} onClick={onDeshacer} disabled={!puedeDeshacer || guardando}
                className="flex items-center gap-1 rounded-md border border-gray-soft px-3 py-1 text-sm text-gray-fore disabled:opacity-40">
                <Icon name="undo" size={16} /> Deshacer
            </button>
        </>
    );
}
