import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'oidc-client-ts';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthCallback } from '../pages/AuthCallback';
import { LoggedOut } from '../pages/LoggedOut';
import { AuthProvider } from './AuthContext';
import { useAuth } from './useAuth';
import { userManager } from './oidc';
import { RequireAuth } from './RequireAuth';
import { ALLOWED_ROLES, ROLES } from './roles';
import { guardarTokenAcceso, leerTokenAcceso } from './tokenAcceso';

const usuario = (perfil: Record<string, unknown>) =>
    ({ access_token: 'token-acceso', id_token: 'token-id', profile: perfil }) as unknown as User;

const ANA = usuario({ preferred_username: 'Ana Pérez', email: 'ana@tq.com.co', role: ROLES.PLANNER });
const SIN_ROLES = usuario({ name: 'Luis Gómez', upn: 'luis@tq.com.co', roles: ['ERPTQ.OtraApp.Usuario'] });

const Sonda = () => {
    const { authData, loading, signin, signout } = useAuth();
    return (
        <>
            <output data-testid="sonda">{loading ? 'cargando' : JSON.stringify({ ...authData, claims: undefined })}</output>
            <button onClick={() => signin('/healthcheck')}>entrar</button>
            <button onClick={() => signout()}>salir</button>
        </>
    );
};

const leerSonda = async () => JSON.parse((await screen.findByText(/username/)).textContent!);

const montar = (elemento: React.ReactNode, ruta = '/') =>
    render(
        <AuthProvider>
            <MemoryRouter initialEntries={[ruta]}>
                <Routes>
                    <Route path="/logout" element={<p>pantalla de salida</p>} />
                    <Route path="/healthcheck" element={<p>destino</p>} />
                    <Route path="*" element={elemento} />
                </Routes>
            </MemoryRouter>
        </AuthProvider>,
    );

describe('AuthProvider', () => {
    it('extrae la identidad de los claims y guarda el token solo en memoria', async () => {
        localStorage.setItem('token', 'heredado');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);

        render(<AuthProvider><Sonda /></AuthProvider>);

        expect(await leerSonda()).toEqual({
            username: 'Ana Pérez', email: 'ana@tq.com.co', roles: [ROLES.PLANNER], accessToken: 'token-acceso', idToken: 'token-id',
        });
        expect(leerTokenAcceso()).toBe('token-acceso');
        expect(localStorage.getItem('token')).toBeNull();
    });

    it('sin sesión deja la identidad vacía y sin token', async () => {
        guardarTokenAcceso('viejo');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);

        render(<AuthProvider><Sonda /></AuthProvider>);

        expect((await leerSonda()).username).toBeNull();
        expect(leerTokenAcceso()).toBeNull();
    });

    it('con la autenticación desactivada entrega un usuario simulado sin correo, con todos los roles', async () => {
        vi.stubEnv('VITE_AUTH_DISABLED', 'true');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);

        render(<AuthProvider><Sonda /></AuthProvider>);

        expect(await leerSonda()).toMatchObject({ username: 'Usuario simulado', email: null, roles: ALLOWED_ROLES });
    });

    it('con la autenticación desactivada y un rol simulado lleva el nombre del rol, para las capturas y los videos', async () => {
        vi.stubEnv('VITE_AUTH_DISABLED', 'true');
        vi.stubEnv('VITE_AUTH_DISABLED_ROLES', ` ${ROLES.PLANNER} , `);
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);

        render(<AuthProvider><Sonda /></AuthProvider>);

        expect(await leerSonda()).toMatchObject({ username: 'Planner (simulado)', email: null, roles: [ROLES.PLANNER] });
    });

    it('sigue los eventos de sesión cargada y cerrada', async () => {
        let alCargar: (u: User) => void = () => {};
        let alCerrar: () => void = () => {};
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        vi.spyOn(userManager.events, 'addUserLoaded').mockImplementation(cb => { alCargar = cb; return () => {}; });
        vi.spyOn(userManager.events, 'addUserUnloaded').mockImplementation(cb => { alCerrar = cb as () => void; return () => {}; });
        render(<AuthProvider><Sonda /></AuthProvider>);
        await leerSonda();

        act(() => alCargar(SIN_ROLES));
        expect(await leerSonda()).toMatchObject({ username: 'Luis Gómez', email: 'luis@tq.com.co', roles: ['ERPTQ.OtraApp.Usuario'] });
        expect(leerTokenAcceso()).toBe('token-acceso');

        act(() => alCerrar());
        expect(leerTokenAcceso()).toBeNull();
    });

    it('inicia sesión con la ruta de retorno y cierra sesión contra el proveedor', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);
        const redirigir = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue();
        vi.spyOn(userManager, 'removeUser').mockResolvedValue();
        vi.spyOn(userManager, 'clearStaleState').mockResolvedValue();
        const cerrar = vi.spyOn(userManager, 'signoutRedirect').mockResolvedValue();
        render(<AuthProvider><Sonda /></AuthProvider>);
        await leerSonda();

        await userEvent.click(screen.getByText('entrar'));
        await userEvent.click(screen.getByText('salir'));

        expect(redirigir).toHaveBeenCalledWith({ state: { returnUrl: '/healthcheck' } });
        expect(cerrar).toHaveBeenCalledWith({ post_logout_redirect_uri: `${window.location.origin}/logout` });
        expect(localStorage.getItem('loggedOut')).toBe('true');
    });
});

describe('RequireAuth', () => {
    const protegido = <RequireAuth allowedRoles={ALLOWED_ROLES}><p>contenido protegido</p></RequireAuth>;

    it('muestra el contenido a un usuario con rol permitido', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);

        montar(protegido);

        expect(screen.getByTestId('auth-require-loading')).toBeInTheDocument();
        expect(await screen.findByText('contenido protegido')).toBeInTheDocument();
    });

    it('niega el acceso sin rol permitido y permite cerrar sesión', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(SIN_ROLES);
        vi.spyOn(userManager, 'removeUser').mockResolvedValue();
        vi.spyOn(userManager, 'clearStaleState').mockResolvedValue();
        const cerrar = vi.spyOn(userManager, 'signoutRedirect').mockResolvedValue();

        montar(protegido);
        await userEvent.click(await screen.findByTestId('auth-access-denied-logout-button'));

        expect(screen.getByTestId('auth-access-denied-username')).toHaveTextContent('Luis Gómez');
        expect(screen.getByTestId('auth-access-denied-email')).toHaveTextContent('luis@tq.com.co');
        expect(screen.getByTestId('auth-access-denied-role-erptq-otraapp-usuario')).toBeInTheDocument();
        expect(cerrar).toHaveBeenCalled();
    });

    it('sin sesión redirige al proveedor con la ruta solicitada', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        const redirigir = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue();

        montar(protegido, '/reportes?anio=2026');

        await vi.waitFor(() => expect(redirigir).toHaveBeenCalledWith({ state: { returnUrl: '/reportes?anio=2026' } }));
    });

    it('muestra el error si no logra redirigir al proveedor', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        vi.spyOn(userManager, 'signinRedirect').mockRejectedValue(new Error('proveedor caído'));

        montar(protegido);

        expect(await screen.findByTestId('auth-require-error')).toHaveTextContent('Error iniciando sesión: proveedor caído');
    });

    it.each([
        ['después de cerrar sesión', '/', true],
        ['si el proveedor devolvió un error', '/?error=access_denied', false],
    ])('lleva a la pantalla de salida %s', async (_caso, ruta, cerroSesion) => {
        if (cerroSesion) localStorage.setItem('loggedOut', 'true');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        const redirigir = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue();

        montar(protegido, ruta);

        expect(await screen.findByText('pantalla de salida')).toBeInTheDocument();
        expect(redirigir).not.toHaveBeenCalled();
    });

    it('con la autenticación desactivada aplica igual los roles', async () => {
        vi.stubEnv('VITE_AUTH_DISABLED', 'true');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);

        montar(<RequireAuth allowedRoles={['ERPTQ.OtraApp.Administrador']}><p>contenido protegido</p></RequireAuth>);

        expect(await screen.findByTestId('auth-access-denied-title')).toBeInTheDocument();
    });
});

describe('AuthCallback', () => {
    it('completa el inicio de sesión y vuelve a la ruta solicitada', async () => {
        localStorage.setItem('loggedOut', 'true');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        vi.spyOn(userManager, 'signinRedirectCallback').mockResolvedValue({ state: { returnUrl: '/healthcheck' } } as unknown as User);

        montar(<AuthCallback />, '/auth/callback');

        expect(await screen.findByText('destino')).toBeInTheDocument();
        expect(localStorage.getItem('loggedOut')).toBeNull();
    });

    it('vuelve al inicio si el proveedor rechaza la respuesta', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        vi.spyOn(userManager, 'signinRedirectCallback').mockRejectedValue(new Error('state inválido'));

        render(
            <MemoryRouter initialEntries={['/auth/callback']}>
                <Routes>
                    <Route path="/" element={<p>inicio</p>} />
                    <Route path="/auth/callback" element={<AuthCallback />} />
                </Routes>
            </MemoryRouter>,
        );

        expect(await screen.findByText('inicio')).toBeInTheDocument();
    });
});

describe('LoggedOut', () => {
    it('limpia la sesión local y permite volver a entrar', async () => {
        localStorage.setItem('oidc.user', 'x');
        sessionStorage.setItem('oidc.state', 'y');
        vi.spyOn(userManager, 'getUser').mockResolvedValue(null);
        vi.spyOn(userManager, 'removeUser').mockResolvedValue();
        vi.spyOn(userManager, 'clearStaleState').mockResolvedValue();
        const redirigir = vi.spyOn(userManager, 'signinRedirect').mockResolvedValue();

        render(<AuthProvider><LoggedOut /></AuthProvider>);
        await userEvent.click(screen.getByTestId('auth-logged-out-signin-button'));

        expect(localStorage.getItem('oidc.user')).toBeNull();
        expect(sessionStorage.getItem('oidc.state')).toBeNull();
        expect(localStorage.getItem('loggedOut')).toBe('true');
        expect(redirigir).toHaveBeenCalledWith({ state: { returnUrl: '/' } });
    });
});
