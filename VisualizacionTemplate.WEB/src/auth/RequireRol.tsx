import { Icon } from '../components/Common/Icon';
import { puedeVer } from './roles';
import { useAuth } from './useAuth';

interface RequireRolProps {
    roles: readonly string[];
    children: React.ReactNode;
}

export const RequireRol = ({ roles, children }: RequireRolProps) => {
    const { authData } = useAuth();

    if (puedeVer(authData.roles, roles)) return <>{children}</>;

    return (
        <div data-testid="auth-pantalla-denegada" className="flex flex-col items-center justify-center h-full gap-2 text-gray">
            <Icon name="lock" size={40} />
            <h2 className="text-xl font-bold text-gray-fore">Sin permiso</h2>
            <p>No tiene permisos para ver esta pantalla.</p>
        </div>
    );
};
