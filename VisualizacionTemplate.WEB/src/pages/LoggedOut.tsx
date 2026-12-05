import { useEffect } from 'react';
import { useAuth } from '../auth/useAuth';
import { userManager } from '../auth/oidc';

const limpiarOidc = (almacen: Storage) =>
  Object.keys(almacen).filter((k) => k.startsWith('oidc')).forEach((k) => almacen.removeItem(k));

export const LoggedOut = () => {
  const { signin } = useAuth();

  useEffect(() => {
    const hostname = window.location.hostname;
    const parts = hostname.split('.');
    const domains = [hostname];
    if (parts.length > 1) {
      domains.push(`.${parts.slice(-2).join('.')}`);
    }
    document.cookie.split(';').forEach((c) => {
      const eqPos = c.indexOf('=');
      const name = eqPos > -1 ? c.substring(0, eqPos).trim() : c.trim();
      if (!name) return;
      document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
      domains.forEach((d) => {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${d}`;
      });
    });
    limpiarOidc(localStorage);
    limpiarOidc(sessionStorage);
    void Promise.allSettled([userManager.removeUser(), userManager.clearStaleState()]);
    localStorage.setItem('loggedOut', 'true');
  }, []);

  return (
    <div className="flex items-center justify-center h-screen bg-gray-pale">
      <div className="bg-white rounded-xl shadow-sm border border-gray-soft p-6 w-full max-w-md text-center">
        <h2 className="text-xl font-bold text-primary-fore mb-2">Sesión cerrada</h2>
        <p className="text-gray mb-4">Salió del sistema. Para continuar, inicie sesión nuevamente.</p>
        <button
          data-testid="auth-logged-out-signin-button"
          onClick={() => signin('/')}
          className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary-deep transition-colors"
        >
          Iniciar sesión
        </button>
      </div>
    </div>
  );
};
