import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useEffect } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, Contexto, Operacion } from '../types/planeacion.types';
import { GRAFICA_DE_PRUEBA } from './datosDePrueba';
import GraficaPage from './GraficaPage';
import PlaneacionPage from './PlaneacionPage';
import { PlanesProvider } from './PlanesContext';
import { claveDePlan, usePlanes } from './usePlanes';

vi.mock('../../../components/Common/Chart', () => ({ Chart: () => null }));

const CONTEXTO: Contexto = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };
const OPERACION: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 99999 } };
const BLOQUE: Bloque = { meses: [], cerrados: [], marcas: {}, modos: {}, filas: [], alertas: [] };

function PlanDeSoMovil() {
    const { setPlanes } = usePlanes();
    useEffect(() => setPlanes({ [claveDePlan(CONTEXTO)]: { contexto: CONTEXTO, operaciones: [OPERACION] } }), [setPlanes]);
    return null;
}

describe('plan compartido entre SO Móvil y la cuadrícula', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue({ paises: ['Colombia'], lineas: ['Analgésicos'], tipos_venta: ['Comercial'], anos: [2026, 2027], mercados: [{ pais: 'Colombia', linea: 'Analgésicos', nombre: 'Dolor y fiebre', marcas: ['Marca A'] }], inicial: { pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'Dolor y fiebre', marca: 'Marca A' } });
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([]);
        vi.spyOn(planeacionService, 'tablero').mockRejectedValue(new Error('sin tablero'));
    });

    it('rn_79 la cuadrícula abre con el plan que ya existe para su contexto inicial', async () => {
        await act(async () => { render(<PlanesProvider><PlanDeSoMovil /><PlaneacionPage /></PlanesProvider>); });

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenCalledWith(CONTEXTO, [OPERACION]));
        expect(planeacionService.calcular).not.toHaveBeenCalledWith(CONTEXTO, []);
    });

    it('al abrir con planes guardados no hay cambios sin guardar, ni con la carga doble de StrictMode', async () => {
        vi.spyOn(planeacionService, 'planes').mockImplementation(async () => [{ contexto: CONTEXTO, operaciones: [{ ...OPERACION }], version: 1 }]);
        function Cambios() {
            return <p data-testid="cambios">{usePlanes().cambios}</p>;
        }
        await act(async () => { render(<StrictMode><PlanesProvider><Cambios /></PlanesProvider></StrictMode>); });

        await waitFor(() => expect(planeacionService.planes).toHaveBeenCalledTimes(2));
        expect(screen.getByTestId('cambios').textContent).toBe('0');
    });

    it('CA-11-15 la Tabla abre con los filtros elegidos en la Gráfica', async () => {
        vi.spyOn(planeacionService, 'grafica').mockResolvedValue(GRAFICA_DE_PRUEBA);
        const { rerender } = render(<PlanesProvider><GraficaPage /></PlanesProvider>);
        await userEvent.selectOptions(await screen.findByTestId('grafica-mercado'), '');

        rerender(<PlanesProvider><PlaneacionPage /></PlanesProvider>);

        expect(await screen.findByTestId('contexto-mercado')).toHaveValue('');
        expect(screen.getByTestId('contexto-linea')).toHaveValue('Analgésicos');
    });

    it('CA-11-15 al volver a abrir una pantalla con filtros se conserva la selección, sin volver a los predeterminados', async () => {
        vi.spyOn(planeacionService, 'grafica').mockResolvedValue({ ...GRAFICA_DE_PRUEBA, mercados: ['Dolor y fiebre', 'Antigripales'] });
        const { rerender } = render(<PlanesProvider><GraficaPage key="primera" /></PlanesProvider>);
        await userEvent.selectOptions(await screen.findByTestId('grafica-mercado'), 'Antigripales');

        rerender(<PlanesProvider><GraficaPage key="segunda" /></PlanesProvider>);

        expect(await screen.findByTestId('grafica-mercado')).toHaveValue('Antigripales');
        await waitFor(() => expect(planeacionService.contextos).toHaveBeenCalledTimes(2));
        expect(vi.mocked(planeacionService.grafica).mock.lastCall![0]).toMatchObject({ mercado: 'Antigripales', marca: null });
    });
});
