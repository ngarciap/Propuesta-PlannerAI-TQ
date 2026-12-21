import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { Contexto } from '../types/planeacion.types';
import { PlanesProvider } from './PlanesContext';
import { AvisoAlSalir } from './SinGuardar';
import { claveDePlan, usePlanes } from './usePlanes';

const CONTEXTO: Contexto = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };

function PantallaConCambios() {
    const { setPlanes } = usePlanes();
    useEffect(() => setPlanes({ [claveDePlan(CONTEXTO)]: { contexto: CONTEXTO, operaciones: [
        { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 999 } },
    ] } }), [setPlanes]);
    return <p>so-movil</p>;
}

function Cambios() {
    const { cambios } = usePlanes();
    return <span data-testid="cambios">{cambios}</span>;
}

async function montar() {
    const router = createMemoryRouter([{
        path: '/',
        element: <PlanesProvider><AvisoAlSalir /><Cambios /><Link to="/planeacion">Planeación</Link><Outlet /></PlanesProvider>,
        children: [{ path: 'so-movil', element: <PantallaConCambios /> }, { path: 'planeacion', element: <p>planeacion</p> }],
    }], { initialEntries: ['/so-movil'] });
    await act(async () => { render(<RouterProvider router={router} />); });
    await waitFor(() => expect(screen.getByTestId('cambios')).toHaveTextContent('1'));
}

describe('AvisoAlSalir', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([]);
    });

    it('CA-09-16 ir a otra pantalla con cambios sin guardar avisa y, si el Planner sigue, los descarta', async () => {
        await montar();

        await userEvent.click(screen.getByText('Planeación'));
        expect(screen.getByTestId('sin-guardar')).toHaveTextContent('Si no guarda, lo que hizo en esta pantalla se perderá.');
        await userEvent.click(screen.getByTestId('sin-guardar-cancel-button'));
        expect(screen.getByText('so-movil')).toBeInTheDocument();
        expect(screen.getByTestId('cambios')).toHaveTextContent('1');

        await userEvent.click(screen.getByText('Planeación'));
        await userEvent.click(screen.getByTestId('sin-guardar-confirm-button'));

        expect(await screen.findByText('planeacion')).toBeInTheDocument();
        expect(screen.getByTestId('cambios')).toHaveTextContent('0');
    });
});
