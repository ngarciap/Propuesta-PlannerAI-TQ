import { useNavigate } from 'react-router-dom';
import { puedeVer, ROLES } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import './Inicio.css';

function BotonInicio({ tipo, texto, onClick }: { tipo: 'planear' | 'informes'; texto: string; onClick?: () => void }) {
    return (
        <button
            type="button"
            data-testid={`inicio-${tipo}`}
            className={`boton-inicio boton-${tipo}`}
            onClick={onClick}
            aria-disabled={onClick ? undefined : true}
            title={onClick ? undefined : 'Próximamente'}
        >
            {texto}
        </button>
    );
}

export function Inicio() {
    const navegar = useNavigate();
    const { authData } = useAuth();

    return (
        <div className="flex h-full items-center justify-center p-2">
            <div className="flex flex-col w-4/5 h-4/5 gap-5">
                {puedeVer(authData.roles, [ROLES.PLANNER]) && (
                    <BotonInicio tipo="planear" texto="Planear" onClick={() => navegar('/so-movil')} />
                )}
                <BotonInicio tipo="informes" texto="Informes" />
            </div>
        </div>
    );
}
