import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { User } from 'oidc-client-ts';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { AuthProvider } from '../../auth/AuthContext';
import { userManager } from '../../auth/oidc';
import { ROLES } from '../../auth/roles';
import { nombreApp } from '../../core/env';
import { MainLayout } from './MainLayout';
import { menuItems } from './menuItems';

const ANA = { access_token: 't', profile: { preferred_username: 'Ana María Pérez', email: 'ana@tq.com.co', role: ROLES.ADMIN } } as unknown as User;
const LUIS = { access_token: 't', profile: { preferred_username: 'Luis Gómez', email: 'luis@tq.com.co', role: ROLES.PLANNER } } as unknown as User;

const montar = (ruta: string) =>
    render(
        <AuthProvider>
            <MemoryRouter initialEntries={[ruta]}>
                <Routes>
                    <Route path="/" element={<MainLayout />}>
                        <Route index element={<p>inicio</p>} />
                        <Route path="healthcheck" element={<p>diagnóstico</p>} />
                        <Route path="*" element={<p>otra</p>} />
                    </Route>
                </Routes>
            </MemoryRouter>
        </AuthProvider>,
    );

const anchoDeVentana = (ancho: number) => {
    window.innerWidth = ancho;
    act(() => { window.dispatchEvent(new Event('resize')); });
};

const INFORMES = ['Análisis Corto Plazo', 'Análisis Largo Plazo', 'Gráficas 4 en 1', 'Gráficas 4 en 1 Rx', 'Visuales Presidencia'];

describe('MainLayout', () => {
    beforeEach(() => {
        window.innerWidth = 1280;
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);
    });

    it('titula la página según el menú y muestra al usuario', async () => {
        montar('/healthcheck');

        expect(await screen.findByText('AM')).toBeInTheDocument();
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Configuración > HealthCheck');
        expect(document.title).toBe(`Configuración > HealthCheck | ${nombreApp}`);
        expect(screen.getByText('ana@tq.com.co')).toBeInTheDocument();
        expect(screen.getByText('diagnóstico')).toBeInTheDocument();
    });

    it('usa el título genérico en rutas fuera del menú', () => {
        montar('/reportes');

        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(nombreApp);
        expect(document.title).toBe(nombreApp);
    });

    it('en escritorio el menú empieza colapsado en íconos y sigue como lo dejó el usuario al navegar', async () => {
        montar('/');
        const menu = screen.getByTestId('layout-sidebar-container');
        expect(menu).toHaveClass('w-20');

        await userEvent.click(screen.getByTestId('layout-sidebar-nav-link-inicio'));
        expect(menu).toHaveClass('w-20');

        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        await userEvent.click(await screen.findByTestId('layout-sidebar-nav-child-healthcheck'));
        expect(menu).toHaveClass('w-72');
    });

    it('al cambiar el tamaño de la ventana conserva el menú, y lo cierra al pasar entre escritorio y móvil', async () => {
        montar('/');
        const menu = screen.getByTestId('layout-sidebar-container');
        anchoDeVentana(1100);
        expect(menu).toHaveClass('w-20');

        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        anchoDeVentana(1280);
        expect(menu).toHaveClass('w-72');

        anchoDeVentana(500);
        expect(menu).toHaveClass('-translate-x-full');
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        anchoDeVentana(1280);
        expect(menu).toHaveClass('w-20');
    });

    it('navega desde el menú y colapsa la barra lateral', async () => {
        montar('/');
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));

        await userEvent.click(await screen.findByTestId('layout-sidebar-nav-child-healthcheck'));
        expect(screen.getByText('diagnóstico')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('w-20');
    });

    it('un clic en la parte blanca del menú lo colapsa o lo abre, pero no al tocar una opción', async () => {
        montar('/');
        const menu = await screen.findByTestId('layout-sidebar-container');
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));

        await userEvent.click(await screen.findByTestId('layout-sidebar-nav-child-healthcheck'));
        expect(menu).toHaveClass('w-72');

        await userEvent.click(screen.getByTestId('layout-sidebar-nav'));
        expect(menu).toHaveClass('w-20');

        await userEvent.click(menu);
        expect(menu).toHaveClass('w-72');
    });

    it('abre y cierra el panel de notificaciones', async () => {
        montar('/');

        await userEvent.click(screen.getByTestId('layout-header-notifications-button'));
        expect(screen.getByTestId('layout-notifications-panel')).toHaveClass('translate-x-0');

        await userEvent.click(screen.getByTestId('layout-notifications-close-button'));
        expect(screen.getByTestId('layout-notifications-panel')).toHaveClass('translate-x-full');
    });

    it('en móvil oculta la barra lateral hasta que se abre, y la cierra', async () => {
        montar('/');
        anchoDeVentana(500);
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('-translate-x-full');

        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('translate-x-0');

        await userEvent.click(screen.getByTestId('layout-sidebar-close-button'));
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('-translate-x-full');
    });

    it('en móvil cierra la barra lateral al elegir una opción del menú', async () => {
        montar('/');
        anchoDeVentana(500);
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));

        await userEvent.click(screen.getByTestId('layout-sidebar-nav-child-healthcheck'));

        expect(screen.getByText('diagnóstico')).toBeInTheDocument();
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('-translate-x-full');
    });

    it('oculta del menú lo que el rol del usuario no puede ver', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);

        montar('/');

        expect(await screen.findByText('luis@tq.com.co')).toBeInTheDocument();
        expect(screen.getByTestId('layout-sidebar-nav-link-inicio')).toBeInTheDocument();
        expect(screen.queryByTestId('layout-sidebar-nav-child-healthcheck')).not.toBeInTheDocument();
    });

    it.each([
        ['Administrador', ANA, ['Inicio'], [...INFORMES, 'Configuración meses', 'MER de la App', 'Patrón de Diapositivas', 'HealthCheck']],
        ['Planner', LUIS, ['Inicio'], ['Gráfica', 'SOMóvil', 'Tabla', 'Viabilidad', ...INFORMES, 'Catálogo Herramientas']],
    ])('CA-07-05 el %s ve en el menú solo las opciones de su rol', async (_rol, usuario, enlaces, hijos) => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(usuario);
        montar('/');
        await screen.findByTestId('layout-sidebar-nav-group-configuracion');

        const textos = (tipo: string) => screen.getAllByTestId(new RegExp(`^layout-sidebar-nav-${tipo}-`)).map(e => e.lastElementChild?.textContent);
        expect(textos('link')).toEqual(enlaces);
        expect(textos('child')).toEqual(hijos);
    });

    it('al abrir el menú los grupos están desplegados, y se pliegan y despliegan', async () => {
        montar('/');
        const grupo = await screen.findByTestId('layout-sidebar-nav-group-configuracion');
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        const opciones = screen.getByTestId('layout-sidebar-nav-child-healthcheck').closest('.overflow-hidden');
        expect(grupo).toHaveAttribute('aria-expanded', 'true');
        expect(opciones).not.toHaveAttribute('inert');

        await userEvent.click(grupo);
        expect(grupo).toHaveAttribute('aria-expanded', 'false');
        expect(opciones).toHaveAttribute('inert');

        await userEvent.click(grupo);
        expect(grupo).toHaveAttribute('aria-expanded', 'true');
    });

    it('con el menú colapsado, un clic en un grupo plegado abre el menú y lo despliega', async () => {
        montar('/');
        const grupo = await screen.findByTestId('layout-sidebar-nav-group-configuracion');
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        await userEvent.click(grupo);
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('w-20');

        await userEvent.click(grupo);

        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('w-72');
        expect(grupo).toHaveAttribute('aria-expanded', 'true');
    });

    it('oculta un grupo del menú cuando el rol no puede ver ninguno de sus hijos', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);
        menuItems.push({ title: 'Administración', icon: null, children: [{ title: 'Parámetros', icon: null, path: '/parametros', roles: [ROLES.ADMIN] }] });

        try {
            montar('/');

            expect(await screen.findByText('luis@tq.com.co')).toBeInTheDocument();
            expect(screen.queryByText('Administración')).not.toBeInTheDocument();
        } finally {
            menuItems.pop();
        }
    });

    it('el botón ? abre el Centro de Ayuda en otra pestaña, en la sección del rol', async () => {
        montar('/');

        await screen.findByText('ana@tq.com.co');
        const ayuda = screen.getByTestId('layout-header-help-button');

        expect(ayuda).toHaveAttribute('href', '/Centro-Ayuda.html#rol-administrador');
        expect(ayuda).toHaveAttribute('target', '_blank');
        expect(ayuda).toHaveAttribute('rel', 'noopener noreferrer');
        expect(ayuda).toHaveAccessibleName('Centro de Ayuda (se abre en una pestaña nueva)');
    });

    it('cierra la sesión desde el encabezado', async () => {
        vi.spyOn(userManager, 'removeUser').mockResolvedValue();
        vi.spyOn(userManager, 'clearStaleState').mockResolvedValue();
        const cerrar = vi.spyOn(userManager, 'signoutRedirect').mockResolvedValue();
        montar('/');

        await userEvent.click(screen.getByTestId('layout-header-logout-button'));

        expect(cerrar).toHaveBeenCalled();
    });
});

describe('App', () => {
    it('con sesión válida muestra el inicio dentro del layout', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);

        render(<AuthProvider><App /></AuthProvider>);

        expect(await screen.findByTestId('inicio-informes')).toBeInTheDocument();
        expect(screen.getByTestId('layout-sidebar-nav')).toBeInTheDocument();
    });

    it('un informe muestra «Próximamente» a cualquier rol', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);
        window.history.pushState({}, '', '/informes/visuales-presidencia');

        render(<AuthProvider><App /></AuthProvider>);

        expect(await screen.findByTestId('proximamente-pagina')).toHaveTextContent('Próximamente');
        window.history.pushState({}, '', '/');
    });

    it('niega una pantalla restringida a un rol sin permiso, dentro del layout', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);
        window.history.pushState({}, '', '/healthcheck');

        render(<AuthProvider><App /></AuthProvider>);

        expect(await screen.findByTestId('auth-pantalla-denegada')).toBeInTheDocument();
        expect(screen.getByTestId('layout-sidebar-nav')).toBeInTheDocument();
        window.history.pushState({}, '', '/');
    });

    it('rn_98 solo el Planner tiene el botón del asistente junto a la campana', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);
        render(<AuthProvider><App /></AuthProvider>);
        expect(await screen.findByTestId('layout-header-asistente-button')).toBeInTheDocument();
    });

    it('rn_98 el botón del asistente lleva el ícono «AI» con destello', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);
        render(<AuthProvider><App /></AuthProvider>);
        const boton = await screen.findByTestId('layout-header-asistente-button');
        expect(within(boton).getByTestId('icono-asistente')).toBeInTheDocument();
    });

    it('rn_98 el Administrador no ve el botón del asistente', async () => {
        vi.spyOn(userManager, 'getUser').mockResolvedValue(ANA);
        render(<AuthProvider><App /></AuthProvider>);
        await screen.findByTestId('inicio-informes');
        expect(screen.queryByTestId('layout-header-asistente-button')).not.toBeInTheDocument();
    });
});

describe('MainLayout con asistente', () => {
    const montarConAsistente = () =>
        render(
            <AuthProvider>
                <MemoryRouter>
                    <Routes>
                        <Route path="/" element={<MainLayout asistente={(cerrar) => <button data-testid="panel-cerrar" onClick={cerrar}>panel</button>} />}>
                            <Route index element={<p>inicio</p>} />
                        </Route>
                    </Routes>
                </MemoryRouter>
            </AuthProvider>,
        );

    beforeEach(() => {
        localStorage.clear();
        window.innerWidth = 1280;
        vi.spyOn(userManager, 'getUser').mockResolvedValue(LUIS);
    });

    it('rn_98 «Escribir» abre y cierra el panel lateral y la aplicación lo recuerda', async () => {
        const { unmount } = montarConAsistente();
        const boton = await screen.findByTestId('layout-header-asistente-button');
        expect(screen.queryByTestId('layout-asistente')).not.toBeInTheDocument();

        expect(screen.getByTestId('layout-header-asistente-opciones')).toHaveAttribute('inert');
        await userEvent.hover(boton);
        expect(screen.getByTestId('layout-header-asistente-opciones')).not.toHaveAttribute('inert');
        await userEvent.click(screen.getByTestId('layout-header-asistente-escribir'));
        expect(screen.getByTestId('layout-asistente')).toBeInTheDocument();
        expect(screen.getByTestId('layout-header-asistente-escribir')).toHaveAttribute('aria-pressed', 'true');

        unmount();
        montarConAsistente();
        expect(await screen.findByTestId('layout-asistente')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('panel-cerrar'));
        expect(screen.queryByTestId('layout-asistente')).not.toBeInTheDocument();
        expect(localStorage.getItem('asistente-abierto')).toBe('false');
    });
});
