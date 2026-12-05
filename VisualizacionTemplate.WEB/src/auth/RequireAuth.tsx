import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { authDesactivada } from '../core/env';
import { useAuth } from './useAuth';
import { AccessDenied } from '../pages/AccessDenied';

interface RequireAuthProps {
    children: React.ReactNode;
    allowedRoles?: string[];
}

export const RequireAuth = ({ children, allowedRoles }: RequireAuthProps) => {
    const { user, loading, signin, authData, signout } = useAuth();
    const [error, setError] = useState<string | null>(null);
    const location = useLocation();
    const navigate = useNavigate();
    const authDisabled = authDesactivada();
    const loggedOut = typeof window !== 'undefined' && localStorage.getItem('loggedOut') === 'true';

    useEffect(() => {
        if (authDisabled || loading || user) return;
        const search = location.search || '';
        if (search.includes('code=')) return;
        if (search.includes('error=')) {
            navigate('/logout', { replace: true });
            return;
        }
        if (loggedOut) {
            if (location.pathname !== '/logout') navigate('/logout', { replace: true });
            return;
        }
        const returnUrl = location.pathname + location.search;
        signin(returnUrl).catch(err => {
            setError(err.message || 'Error desconocido al redirigir al login');
        });
    }, [authDisabled, loading, user, location, signin, loggedOut, navigate]);

    if (loading) {
        return (
            <div
                data-testid="auth-require-loading"
                className="flex items-center justify-center h-screen"
            >
                <div className="text-gray">Verificando sesión...</div>
            </div>
        );
    }

    if (authDisabled) {
        if (allowedRoles && allowedRoles.length > 0) {
            const hasAccess = authData.roles.some(r => allowedRoles.includes(r));
            if (!hasAccess) {
                return <AccessDenied />;
            }
        }
        return <>{children}</>;
    }

    if (error) {
        return (
            <div
                data-testid="auth-require-error"
                className="flex items-center justify-center h-screen flex-col gap-4"
            >
                <div className="text-red">Error iniciando sesión: {error}</div>
                <button
                    data-testid="auth-require-retry-button"
                    onClick={() => window.location.reload()}
                    className="px-4 py-2 bg-primary text-white rounded"
                >
                    Reintentar
                </button>
            </div>
        );
    }

    if (!user) {
        return null;
    }

    if (allowedRoles && allowedRoles.length > 0) {
        const hasAccess = authData.roles.some(r => allowedRoles.includes(r));
        if (!hasAccess) {
            return <AccessDenied onSignout={signout} />;
        }
    }

    return <>{children}</>;
};
