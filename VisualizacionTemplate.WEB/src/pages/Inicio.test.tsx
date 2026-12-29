import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../auth/roles';
import { AuthContext, SIN_SESION } from '../auth/useAuth';
import { claveDePlan, PlanesContext, type EstadoPlanes } from '../modules/planeacion/pages/usePlanes';
import type { Operacion, PlanGuardado } from '../modules/planeacion/types/planeacion.types';
import { Inicio } from './Inicio';

const FIJADA: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 999 } };
const plan = (linea: string, operaciones: Operacion[]): PlanGuardado =>
    ({ contexto: { pais: 'Colombia', linea, tipo_venta: 'Comercial', ano: 2027 }, operaciones, version: 1 });

const estadoCon = (planes: PlanGuardado[]): EstadoPlanes => ({
    planes: {}, setPlanes: () => { }, guardados: Object.fromEntries(planes.map((p) => [claveDePlan(p.contexto), p])),
    listo: true, cargar: () => { }, cambios: 0, guardando: false, guardar: async () => { }, descartar: () => { }, descartes: { current: 0 },
    escenario: 'PPTO', setEscenario: () => { }, seleccion: null, setSeleccion: () => { }, ano: null, setAno: () => { },
    forecast: 'oculto', setForecast: () => { }, dashboard: { vista: 'plan_vs_forecast', entidad: '' }, setDashboard: () => { }, enfocar: () => { }, tomarEnfoque: () => null,
});

const RutaActual = () => <p>{useLocation().pathname}</p>;

const montar = (roles: string[], planes: PlanGuardado[] = []) =>
    render(
        <AuthContext.Provider value={{ user: null, loading: false, signin: async () => { }, signout: async () => { }, authData: { ...SIN_SESION, roles } }}>
            <PlanesContext.Provider value={estadoCon(planes)}>
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route path="/" element={<Inicio />} />
                    <Route path="/so-movil" element={<p>so móvil</p>} />
                    <Route path="/planeacion" element={<p>tabla</p>} />
                    <Route path="/grafica" element={<p>gráfica</p>} />
                    <Route path="/informes/*" element={<RutaActual />} />
                </Routes>
            </MemoryRouter>
            </PlanesContext.Provider>
        </AuthContext.Provider>,
    );

describe('Inicio', () => {
    it.each([['inicio-somovil', 'so móvil'], ['inicio-tabla', 'tabla'], ['inicio-grafica', 'gráfica']])('la tarjeta %s lleva al Planner a su pantalla', async (tarjeta, pantalla) => {
        montar([ROLES.PLANNER]);

        await userEvent.click(screen.getByTestId(tarjeta));

        expect(screen.getByText(pantalla)).toBeInTheDocument();
    });

    it.each([
        'analisis-corto-plazo', 'analisis-largo-plazo', 'graficas-4-en-1', 'graficas-4-en-1-rx', 'visuales-presidencia',
    ])('la tarjeta del informe %s lleva a su ruta a quien no es Planner', async (informe) => {
        montar([ROLES.ADMIN]);

        await userEvent.click(screen.getByTestId(`inicio-informe-${informe}`));

        expect(screen.getByText(`/informes/${informe}`)).toBeInTheDocument();
    });

    it('cada informe del menú tiene su ilustración', () => {
        montar([ROLES.PLANNER]);

        const informes = within(screen.getByTestId('inicio-informes')).getAllByRole('link');

        expect(informes).toHaveLength(5);
        informes.forEach((informe) => expect(informe.querySelector('svg')).toBeInTheDocument());
    });

    it('sin el rol Planner solo muestra Informes', () => {
        montar([ROLES.ADMIN], [plan('Analgésicos', [FIJADA])]);

        expect(screen.queryByTestId('inicio-somovil')).not.toBeInTheDocument();
        expect(screen.queryByTestId('inicio-tabla')).not.toBeInTheDocument();
        expect(screen.queryByTestId('inicio-planes-guardados')).not.toBeInTheDocument();
        expect(screen.getByTestId('inicio-informes')).toBeInTheDocument();
    });

    it('cuenta los planes guardados que tienen cifras', () => {
        montar([ROLES.PLANNER], [plan('Analgésicos', [FIJADA]), plan('Gripa', [FIJADA]), plan('Vitaminas', [])]);

        expect(screen.getByTestId('inicio-planes-guardados')).toHaveTextContent('2 planes guardados');
    });

    it('sin planes guardados no muestra la cantidad', () => {
        montar([ROLES.PLANNER]);

        expect(screen.queryByTestId('inicio-planes-guardados')).not.toBeInTheDocument();
    });
});
