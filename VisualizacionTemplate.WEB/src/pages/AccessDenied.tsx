import { useAuth } from '../auth/useAuth';

interface AccessDeniedProps {
    onSignout?: () => void;
}

export const AccessDenied = ({ onSignout }: AccessDeniedProps) => {
    const { authData, signout } = useAuth();
    const handleSignout = onSignout || signout;

    return (
        <div
            data-testid="auth-access-denied-container"
            className="min-h-screen flex items-center justify-center bg-gray-pale"
        >
            <div
                data-testid="auth-access-denied-card"
                className="bg-white rounded-2xl shadow-lg p-10 max-w-md w-full flex flex-col items-center gap-6 text-center"
            >
                <div className="w-16 h-16 rounded-full bg-error-soft flex items-center justify-center">
                    <span className="material-symbols-outlined text-red text-4xl">lock</span>
                </div>

                <div>
                    <h1
                        data-testid="auth-access-denied-title"
                        className="text-2xl font-bold text-gray-fore mb-2"
                    >
                        Acceso Denegado
                    </h1>
                    <p className="text-gray text-sm">No tiene permisos para acceder a esta aplicación.</p>
                </div>

                {authData.username && (
                    <div
                        data-testid="auth-access-denied-user-info"
                        className="w-full bg-gray-pale rounded-lg px-4 py-3 text-left"
                    >
                        <p className="text-xs text-gray mb-1">Sesión iniciada como:</p>
                        <p
                            data-testid="auth-access-denied-username"
                            className="font-semibold text-gray-fore text-sm"
                        >
                            {authData.username}
                        </p>
                        {authData.email && (
                            <p
                                data-testid="auth-access-denied-email"
                                className="text-xs text-gray"
                            >
                                {authData.email}
                            </p>
                        )}
                    </div>
                )}

                <p className="text-sm text-gray">
                    Tu cuenta no tiene los roles necesarios para ingresar.
                    Contacta al administrador del sistema.
                </p>

                {authData.roles.length > 0 && (
                    <details
                        data-testid="auth-access-denied-roles-details"
                        className="w-full text-left text-xs text-gray"
                    >
                        <summary className="cursor-pointer hover:text-primary transition-colors">
                            Roles actuales ({authData.roles.length})
                        </summary>
                        <ul className="mt-2 space-y-1 pl-2">
                            {authData.roles.map(r => (
                                <li
                                    key={r}
                                    data-testid={`auth-access-denied-role-${r.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
                                    className="font-mono bg-gray-pale rounded px-2 py-0.5"
                                >
                                    {r}
                                </li>
                            ))}
                        </ul>
                    </details>
                )}

                <button
                    data-testid="auth-access-denied-logout-button"
                    onClick={handleSignout}
                    className="w-full py-2 px-4 bg-primary text-white rounded-lg hover:bg-primary-deep transition-colors text-sm font-medium"
                >
                    Cerrar Sesión
                </button>
            </div>
        </div>
    );
};
