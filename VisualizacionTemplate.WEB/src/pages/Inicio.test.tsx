import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../auth/roles';
import { AuthContext, SIN_SESION } from '../auth/useAuth';
import { Inicio } from './Inicio';
import { INFORMES } from './muneco';

const montar = (roles: string[]) =>
    render(
        <AuthContext.Provider value={{ user: null, loading: false, signin: async () => { }, signout: async () => { }, authData: { ...SIN_SESION, roles } }}>
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route path="/" element={<Inicio />} />
                    <Route path="/so-movil" element={<p>so móvil</p>} />
                </Routes>
            </MemoryRouter>
        </AuthContext.Provider>,
    );

const principalesDe = (boton: HTMLElement) => {
    const animar = vi.mocked(Element.prototype.animate).mock;
    return animar.results
        .map(r => r.value as Animation & { opciones: KeyframeAnimationOptions })
        .filter((a, i) => boton.contains(animar.contexts[i] as Element) && a.opciones.fill === 'both');
};

describe('Inicio', () => {
    afterEach(() => vi.restoreAllMocks());

    it('Planear lleva al Planner al SO Móvil', async () => {
        montar([ROLES.PLANNER]);

        await userEvent.click(screen.getByTestId('inicio-planear'));

        expect(screen.getByText('so móvil')).toBeInTheDocument();
    });

    it('Informes aún no navega', async () => {
        montar([ROLES.PLANNER]);

        await userEvent.click(screen.getByTestId('inicio-informes'));

        expect(screen.getByTestId('inicio-informes')).toHaveAttribute('aria-disabled', 'true');
        expect(screen.queryByText('so móvil')).not.toBeInTheDocument();
    });

    it('sin el rol Planner no muestra Planear', () => {
        montar([ROLES.ADMIN]);

        expect(screen.queryByTestId('inicio-planear')).not.toBeInTheDocument();
        expect(screen.getByTestId('inicio-informes')).toBeInTheDocument();
    });

    it('el muñeco arranca al pasar el cursor y deshace el recorrido al salir', async () => {
        vi.spyOn(Element.prototype, 'animate');
        montar([ROLES.PLANNER]);
        const boton = screen.getByTestId('inicio-planear');
        const principales = principalesDe(boton);
        expect(principales.length).toBeGreaterThan(5);
        expect(principales.every(a => a.playState === 'paused')).toBe(true);

        await userEvent.hover(boton);
        expect(principales.every(a => a.playState === 'running' && a.playbackRate === 1)).toBe(true);

        principales.forEach(a => { a.currentTime = 1000; });
        await userEvent.unhover(boton);
        expect(principales.every(a => a.playState === 'running' && a.playbackRate < 0)).toBe(true);
    });

    it('con movimiento reducido salta a la pose final sin animar', async () => {
        vi.spyOn(Element.prototype, 'animate');
        vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
        montar([ROLES.PLANNER]);
        const boton = screen.getByTestId('inicio-informes');
        const principales = principalesDe(boton);

        await userEvent.hover(boton);

        expect(principales.every(a => a.playState === 'paused' && a.currentTime === INFORMES.duracion)).toBe(true);
    });
});
