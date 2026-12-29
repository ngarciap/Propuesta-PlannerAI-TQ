import { useState } from 'react';
import { Icon } from '../Common/Icon';
import { IconoAsistente } from '../Common/IconoAsistente';
import type { ControlVoz } from './BarraVoz';

interface BotonAsistenteProps {
    abierto: boolean;
    alternar: () => void;
    voz?: ControlVoz;
}

const OPCION = 'flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors disabled:opacity-40';
const ACTIVA = 'bg-primary text-white';
const INACTIVA = 'text-primary-fore hover:bg-primary-pale';

export function BotonAsistente({ abierto, alternar, voz }: BotonAsistenteProps) {
    const [desplegado, setDesplegado] = useState(false);
    const activo = abierto || voz?.conversando;
    return (
        <div role="group" aria-label="Asistente de planeación" data-testid="layout-header-asistente"
            onMouseEnter={() => setDesplegado(true)} onMouseLeave={() => setDesplegado(false)}
            onFocus={() => setDesplegado(true)}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDesplegado(false); }}
            onKeyDown={(e) => { if (e.key === 'Escape') setDesplegado(false); }}
            className={`relative flex items-center rounded-full border transition-colors duration-200 ${desplegado ? 'border-primary-soft bg-white shadow-sm' : 'border-transparent'}`}>
            <button type="button" onClick={() => setDesplegado(true)} aria-label="Asistente: hablar o escribir" aria-expanded={desplegado}
                data-testid="layout-header-asistente-button"
                className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-colors ${activo ? 'bg-primary-pale text-primary' : 'text-gray'}`}>
                <IconoAsistente size={22} />
            </button>
            <div inert={!desplegado} data-testid="layout-header-asistente-opciones"
                className={`grid max-md:absolute max-md:right-0 max-md:w-max max-md:top-full max-md:rounded-full max-md:bg-white max-md:shadow-lg transition-[grid-template-columns,opacity] duration-200 motion-reduce:transition-none ${desplegado ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'}`}>
                <div className="flex min-w-0 items-center gap-1 overflow-hidden max-md:p-1">
                    {voz && (
                        <button type="button" data-testid="layout-header-asistente-hablar" disabled={!voz.soportado} aria-pressed={voz.conversando}
                            onClick={voz.conversando ? voz.terminar : voz.conversar}
                            title={voz.soportado ? 'Hablar con el asistente y moverse por la aplicación' : 'Este navegador no permite la voz; use Chrome o Edge.'}
                            className={`${OPCION} ${voz.conversando ? ACTIVA : INACTIVA}`}>
                            <Icon name="mic" size={18} /> Hablar
                        </button>
                    )}
                    <button type="button" data-testid="layout-header-asistente-escribir" aria-pressed={abierto} onClick={alternar}
                        title="Abrir o cerrar el panel para escribir" className={`${OPCION} mr-1 ${abierto ? ACTIVA : INACTIVA}`}>
                        <Icon name="keyboard" size={18} /> Escribir
                    </button>
                </div>
            </div>
        </div>
    );
}
