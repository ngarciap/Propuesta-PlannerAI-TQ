import { useNavigate } from 'react-router-dom';
import { puedeVer, ROLES } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import './Inicio.css';

type Accion = 'planear' | 'informes';

function Muneco({ accion }: { accion: Accion }) {
    return (
        <svg className={`muneco muneco-${accion}`} viewBox="0 0 60 90" aria-hidden="true">
            <g className="muneco-cuerpo" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none">
                <g className="muneco-cabeza">
                    <circle cx="30" cy="18" r="8" />
                    {accion === 'planear' && (
                        <g className="muneco-gafas" strokeWidth="1.5">
                            <circle cx="26.5" cy="17" r="2.6" />
                            <circle cx="33.5" cy="17" r="2.6" />
                            <line x1="29.1" y1="17" x2="30.9" y2="17" />
                        </g>
                    )}
                </g>
                <line x1="30" y1="26" x2="30" y2="55" />
                <line x1="30" y1="55" x2="20" y2="80" />
                <line x1="30" y1="55" x2="40" y2="80" />
                <line className="muneco-brazo-izq" x1="30" y1="32" x2="18" y2="46" />
                <line className="muneco-brazo-der" x1="30" y1="32" x2="42" y2="46" />
                {accion === 'planear' && (
                    <g className="muneco-idea" fill="currentColor" stroke="none">
                        <circle cx="44" cy="10" r="1.5" />
                        <circle cx="49" cy="6" r="2" />
                        <circle cx="55" cy="2" r="2.5" />
                    </g>
                )}
                {accion === 'informes' && (
                    <g className="muneco-tabla" strokeWidth="1.5">
                        <rect x="21" y="36" width="18" height="16" rx="1.5" fill="var(--color-gray-pale)" />
                        <line x1="24" y1="41" x2="36" y2="41" />
                        <line x1="24" y1="45" x2="36" y2="45" />
                        <line x1="24" y1="49" x2="32" y2="49" />
                    </g>
                )}
            </g>
        </svg>
    );
}

export function Inicio() {
    const navegar = useNavigate();
    const { authData } = useAuth();

    return (
        <div className="flex flex-col items-center justify-center h-full gap-6 p-6">
            <h2 className="text-2xl font-bold text-gray-fore">Bienvenido a la Plantilla de Visualización</h2>
            <div className="flex flex-col gap-4 w-full max-w-xl">
                {puedeVer(authData.roles, [ROLES.PLANNER]) && (
                    <button type="button" data-testid="inicio-planear" className="boton-inicio" onClick={() => navegar('/so-movil')}>
                        <span>Planear</span>
                        <Muneco accion="planear" />
                    </button>
                )}
                <button type="button" data-testid="inicio-informes" className="boton-inicio" aria-disabled="true" title="Próximamente">
                    <span>Informes</span>
                    <Muneco accion="informes" />
                </button>
            </div>
        </div>
    );
}
