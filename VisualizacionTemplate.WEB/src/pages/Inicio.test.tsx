import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../auth/roles';
import { AuthContext, SIN_SESION } from '../auth/useAuth';
import { Inicio } from './Inicio';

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

describe('Inicio', () => {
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
});
