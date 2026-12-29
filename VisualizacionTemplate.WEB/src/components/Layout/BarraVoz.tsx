import { Icon } from '../Common/Icon';

export interface ControlVoz {
    soportado: boolean;
    conversando: boolean;
    hablando: boolean;
    pensando: boolean;
    error: string | null;
    oido: string;
    respuesta: string;
    conversar: () => void;
    terminar: () => void;
    interrumpir: () => void;
    cerrarError: () => void;
}

interface BarraVozProps {
    voz: ControlVoz;
    panelAbierto: boolean;
    onVerChat: () => void;
}

const BOTON = 'flex items-center gap-1 rounded-md border border-gray-soft px-2 py-1 text-xs text-gray-fore hover:bg-gray-pale';

export function BarraVoz({ voz, panelAbierto, onVerChat }: BarraVozProps) {
    if (!voz.conversando && !voz.error) return null;
    const estado = voz.error ?? (voz.hablando ? 'Hablando…' : voz.pensando ? 'Pensando…' : 'Escuchando…');
    return (
        <section data-testid="voz-barra" aria-label="Conversación por voz"
            className={`fixed flex flex-wrap items-center gap-2 inset-x-2 bottom-2 z-[45] rounded-xl border border-primary-soft bg-white p-3 shadow-lg md:inset-x-auto md:top-[4.5rem] md:bottom-auto md:w-80 ${panelAbierto ? 'md:right-[25rem]' : 'md:right-4'}`}>
            <p data-testid="voz-estado" role="status" className={`flex flex-1 items-center gap-2 text-sm font-semibold ${voz.error ? 'text-error-fore' : 'text-primary-fore'}`}>
                <Icon name={voz.error ? 'mic_off' : voz.hablando ? 'volume_up' : 'mic'} size={18} /> {estado}
            </p>
            {!panelAbierto && voz.oido && <p data-testid="voz-oido" className="w-full text-sm text-gray">«{voz.oido}»</p>}
            {!panelAbierto && voz.respuesta && <p data-testid="voz-respuesta" className="max-h-40 w-full overflow-auto text-sm text-gray-fore">{voz.respuesta}</p>}
            <div className="flex flex-wrap gap-2">
                {voz.hablando && <button type="button" data-testid="voz-interrumpir" onClick={voz.interrumpir} className={BOTON}>Interrumpir</button>}
                {voz.conversando
                    ? <button type="button" data-testid="voz-terminar" onClick={voz.terminar} className={BOTON}>Terminar</button>
                    : <button type="button" data-testid="voz-cerrar" onClick={voz.cerrarError} className={BOTON}>Cerrar</button>}
                {!panelAbierto && <button type="button" data-testid="voz-ver-chat" onClick={onVerChat} className={BOTON}>Ver en el chat</button>}
            </div>
        </section>
    );
}
