import { useEffect, useState } from 'react';
import { User } from 'oidc-client-ts';
import { authDesactivada, rolesSimulados } from '../core/env';
import { oidcFaltante, userManager } from './oidc';
import { guardarTokenAcceso } from './tokenAcceso';
import { ALLOWED_ROLES } from './roles';
import { AuthContext, SIN_SESION, type AuthData } from './useAuth';

const extractAuthData = (u: User | null): AuthData => {
  if (authDesactivada()) {
    const simulados = rolesSimulados();
    const roles = simulados.length ? simulados : [...ALLOWED_ROLES];
    return {
      username: roles.length === 1 ? `${roles[0].split('.').pop()} (simulado)` : 'Usuario simulado',
      email: null,
      roles,
      claims: { role: roles },
      accessToken: 'mock_token',
      idToken: 'mock_token',
    };
  }
  if (!u) return SIN_SESION;
  const claims = u.profile || {};
  const roleClaim = (claims['role'] ?? claims['roles']) as string | string[] | undefined;
  const roles = Array.isArray(roleClaim) ? roleClaim : roleClaim ? [roleClaim] : [];
  const username =
    (claims['preferred_username'] as string) ??
    (claims['username'] as string) ??
    (claims['unique_name'] as string) ??
    (claims['name'] as string) ??
    null;
  const email =
    (claims['email'] as string) ??
    (claims['upn'] as string) ??
    null;
  return {
    username,
    email,
    roles,
    claims,
    accessToken: u.access_token ?? null,
    idToken: u.id_token ?? null,
  };
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authData, setAuthData] = useState<AuthData>(SIN_SESION);

  useEffect(() => {
    let mounted = true;
    localStorage.removeItem('token');
    userManager.getUser().then((u) => {
      if (!mounted) return;
      setUser(u);
      setLoading(false);
      setAuthData(extractAuthData(u));
      guardarTokenAcceso(u?.access_token ?? null);
    });

    const onLoaded = (u: User) => {
      setUser(u);
      setAuthData(extractAuthData(u));
      guardarTokenAcceso(u?.access_token ?? null);
    };
    const onUnloaded = () => {
      setUser(null);
      guardarTokenAcceso(null);
    };

    userManager.events.addUserLoaded(onLoaded);
    userManager.events.addUserUnloaded(onUnloaded);

    return () => {
      mounted = false;
      userManager.events.removeUserLoaded(onLoaded);
      userManager.events.removeUserUnloaded(onUnloaded);
    };
  }, []);

  const signin = async (returnUrl?: string) => {
    const faltan = oidcFaltante();
    if (faltan.length) throw new Error(`Falta configurar ${faltan.join(' y ')} en el ambiente.`);
    try {
      await userManager.signinRedirect({
        state: { returnUrl: returnUrl || window.location.pathname + window.location.search },
      });
    } catch (err) {
      console.error('Signin failed', err);
      throw err;
    }
  };

  const signout = async () => {
    localStorage.setItem('loggedOut', 'true');
    await Promise.allSettled([userManager.removeUser(), userManager.clearStaleState()]);
    await userManager.signoutRedirect({
      post_logout_redirect_uri: `${window.location.origin}/logout`,
    });
  };

  return (
    <AuthContext.Provider value={{ user, loading, signin, signout, authData }}>
      {children}
    </AuthContext.Provider>
  );
};
