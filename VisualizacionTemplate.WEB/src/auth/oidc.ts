import { UserManager, WebStorageStateStore } from 'oidc-client-ts';
import { leerEnv } from '../core/env';

const enDesarrollo = import.meta.env.DEV;
const authority = leerEnv('VITE_OIDC_AUTHORITY') ?? (enDesarrollo ? 'https://componenteseguridadidentsrvdesa.azurewebsites.net' : '');
const client_id = leerEnv('VITE_OIDC_CLIENT_ID') ?? (enDesarrollo ? 'ERPTQ.TEMPLATE' : '');
const redirectPath = leerEnv('VITE_OIDC_REDIRECT_PATH') ?? '/auth/callback';
const logoutRedirectPath = leerEnv('VITE_OIDC_LOGOUT_REDIRECT_PATH') ?? '/';
const redirect_uri = `${window.location.origin}${redirectPath}`;
const post_logout_redirect_uri = `${window.location.origin}${logoutRedirectPath}`;
const scope = leerEnv('VITE_OIDC_SCOPE') ?? 'openid profile roles ERP_TQ';

export const oidcFaltante = (): string[] =>
  [['VITE_OIDC_AUTHORITY', authority], ['VITE_OIDC_CLIENT_ID', client_id]].filter(([, valor]) => !valor).map(([nombre]) => nombre);

export const userManager = new UserManager({
  authority,
  client_id,
  redirect_uri,
  post_logout_redirect_uri,
  response_type: 'code',
  scope,
  automaticSilentRenew: false,
  revokeTokensOnSignout: true,
  loadUserInfo: true,
  userStore: new WebStorageStateStore({ store: window.sessionStorage }),
});
