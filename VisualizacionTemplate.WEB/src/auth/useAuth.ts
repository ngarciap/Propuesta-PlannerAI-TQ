import { createContext, useContext } from 'react';
import type { User } from 'oidc-client-ts';

export type AuthData = {
  username: string | null;
  email: string | null;
  roles: string[];
  claims: Record<string, unknown>;
  accessToken: string | null;
  idToken: string | null;
};

export type AuthContextType = {
  user: User | null;
  loading: boolean;
  signin: (returnUrl?: string) => Promise<void>;
  signout: () => Promise<void>;
  authData: AuthData;
};

export const SIN_SESION: AuthData = { username: null, email: null, roles: [], claims: {}, accessToken: null, idToken: null };

export const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signin: async () => { },
  signout: async () => { },
  authData: SIN_SESION,
});

export const useAuth = () => useContext(AuthContext);
