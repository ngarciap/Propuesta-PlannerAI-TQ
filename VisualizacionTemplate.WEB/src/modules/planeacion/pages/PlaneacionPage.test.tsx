import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import { BLOQUE, CONTEXTOS, GRAFICO } from './datosDePrueba';
import PlaneacionPage from './PlaneacionPage';

describe('PlaneacionPage', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue(CONTEXTOS);
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'tablero').mockResolvedValue(GRAFICO);
    });

    it('carga el plan del último año disponible con la cuadrícula y los dashboards', async () => {
        render(<PlaneacionPage />);

        expect(await screen.findByTestId('planeacion-cuadricula')).toBeInTheDocument();
        expect(planeacionService.calcular).toHaveBeenCalledWith({ pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 }, []);
        expect(screen.getByTestId('celda-marca-marca-a-participacion-1')).toHaveTextContent('10,0 %');
        expect(await screen.findByTestId('dashboards-grafico')).toBeInTheDocument();
    });

    it('rn_43 fijar una celda envía la operación y deshacer la retira', async () => {
        render(<PlaneacionPage />);
        await userEvent.click(await screen.findByTestId('celda-marca-marca-a-participacion-3'));
        await userEvent.clear(screen.getByTestId('celda-marca-marca-a-participacion-3-input'));
        await userEvent.type(screen.getByTestId('celda-marca-marca-a-participacion-3-input'), '12,5{Enter}');

        const op = { tipo: 'fijar_celdas', variable: 'participacion', entidad: 'Marca A', valores: { 3: 0.125 } };
        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), [op]));
        expect(screen.getByTestId('planeacion-cambios')).toHaveTextContent('1 cambio(s)');

        await userEvent.click(screen.getByTestId('planeacion-deshacer'));
        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), []));
    });

    it('rn_43 una cifra en el total del año se reparte con el método elegido', async () => {
        render(<PlaneacionPage />);
        await userEvent.selectOptions(await screen.findByTestId('planeacion-metodo'), 'iguales');
        await userEvent.click(screen.getByTestId('total-marca-marca-a-evacuacion-ano'));
        await userEvent.clear(screen.getByTestId('total-marca-marca-a-evacuacion-ano-input'));
        await userEvent.type(screen.getByTestId('total-marca-marca-a-evacuacion-ano-input'), '2.400{Enter}');

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), [
            { tipo: 'fijar_restriccion', variable: 'evacuacion', entidad: 'Marca A', periodo: 'ano', valor: 2400, metodo: 'iguales' },
        ]));
    });

    it('una contradicción del motor se muestra y no cambia el plan', async () => {
        render(<PlaneacionPage />);
        await screen.findByTestId('planeacion-cuadricula');
        vi.mocked(planeacionService.calcular).mockRejectedValueOnce(new Error('Las marcas foco suman 6.000 y superan el total línea 5.000.'));

        await userEvent.click(screen.getByTestId('celda-mercado-m1-1'));
        await userEvent.type(screen.getByTestId('celda-mercado-m1-1-input'), '5{Enter}');

        expect(await screen.findByTestId('planeacion-error')).toHaveTextContent('superan el total línea');
        expect(screen.getByTestId('planeacion-cambios')).toHaveTextContent('0 cambio(s)');
    });

    it('rn_45 marcas foco envía la redistribución con el total línea', async () => {
        render(<PlaneacionPage />);
        await userEvent.click(await screen.findByTestId('planeacion-marcas-foco'));
        await userEvent.type(screen.getByTestId('marcas-foco-marca-a'), '2.000');
        await userEvent.type(screen.getByTestId('marcas-foco-total'), '5.000');
        await userEvent.click(screen.getByTestId('marcas-foco-confirm-button'));

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), [
            { tipo: 'redistribuir_marcas', periodo: 'ano', focos: { 'Marca A': 2000 }, total_linea: 5000, metodo: 'peso_historico' },
        ]));
    });

    it('rn_42 cambiar el contexto recalcula con el plan propio de ese contexto', async () => {
        render(<PlaneacionPage />);
        await userEvent.selectOptions(await screen.findByTestId('contexto-ano'), '2026');

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(
            { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2026 }, []));
    });

    it('CA-01-01 la celda fijada queda en amarillo hasta guardar y deshacer no pasa de lo guardado', async () => {
        vi.spyOn(planeacionService, 'guardarPlanes').mockImplementation((planes) =>
            Promise.resolve(planes.map((p) => ({ ...p, version: p.version + 1 }))));
        render(<PlaneacionPage />);
        await userEvent.click(await screen.findByTestId('celda-marca-marca-a-participacion-3'));
        await userEvent.type(screen.getByTestId('celda-marca-marca-a-participacion-3-input'), '{Control>}a{/Control}12,5{Enter}');

        await waitFor(() => expect(screen.getByTestId('celda-marca-marca-a-participacion-3')).toHaveClass('bg-pending-soft'));
        expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)');

        await userEvent.click(screen.getByTestId('planeacion-guardar'));

        await waitFor(() => expect(screen.getByTestId('celda-marca-marca-a-participacion-3')).not.toHaveClass('bg-pending-soft'));
        expect(planeacionService.guardarPlanes).toHaveBeenCalledWith([expect.objectContaining({ version: 0 })]);
        expect(screen.getByTestId('planeacion-deshacer')).toBeDisabled();
    });

    async function digitarParticipacion(mes: number, texto: string) {
        await userEvent.click(await screen.findByTestId(`celda-marca-marca-a-participacion-${mes}`));
        await userEvent.type(screen.getByTestId(`celda-marca-marca-a-participacion-${mes}-input`), `{Control>}a{/Control}${texto}{Enter}`);
        await waitFor(() => expect(screen.getByTestId(`celda-marca-marca-a-participacion-${mes}`)).toHaveClass('bg-pending-soft'));
    }

    it('CA-01-02 deshacer descarta de una vez todas las celdas sin guardar y deja los filtros', async () => {
        render(<PlaneacionPage />);
        await digitarParticipacion(3, '12,5');
        await digitarParticipacion(4, '13');
        expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (2)');

        await userEvent.click(screen.getByTestId('planeacion-deshacer'));

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(
            { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 }, []));
        expect(screen.getByTestId('celda-marca-marca-a-participacion-3')).not.toHaveClass('bg-pending-soft');
        expect(screen.getByTestId('celda-marca-marca-a-participacion-4')).not.toHaveClass('bg-pending-soft');
        expect(screen.getByTestId('planeacion-guardar')).toBeDisabled();
        expect(screen.getByTestId('planeacion-deshacer')).toBeDisabled();
        expect(screen.getByTestId('contexto-ano')).toHaveValue('2027');
    });

    it('CA-01-03 cambiar el año con cambios sin guardar avisa y solo cambia si el Planner los descarta', async () => {
        render(<PlaneacionPage />);
        await digitarParticipacion(3, '12,5');

        await userEvent.selectOptions(screen.getByTestId('contexto-ano'), '2026');
        expect(screen.getByTestId('sin-guardar')).toHaveTextContent('Si no guarda, lo que hizo en esta pantalla se perderá.');
        await userEvent.click(screen.getByTestId('sin-guardar-cancel-button'));
        expect(screen.queryByTestId('sin-guardar')).not.toBeInTheDocument();
        expect(screen.getByTestId('contexto-ano')).toHaveValue('2027');
        expect(screen.getByTestId('celda-marca-marca-a-participacion-3')).toHaveClass('bg-pending-soft');

        await userEvent.selectOptions(screen.getByTestId('contexto-ano'), '2026');
        await userEvent.click(screen.getByTestId('sin-guardar-confirm-button'));

        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(
            { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2026 }, []));
        expect(screen.getByTestId('planeacion-guardar')).toBeDisabled();
    });

    it('CA-01-04 mercado y marca filtran las filas y el total sigue siendo el de toda la línea', async () => {
        vi.mocked(planeacionService.calcular).mockResolvedValue({
            ...BLOQUE, marcas: { 'Marca A': 'M1', 'Marca B': 'M3' }, modos: { ...BLOQUE.modos, 'Marca B': BLOQUE.modos['Marca A'] },
            filas: [...BLOQUE.filas, { ...BLOQUE.filas[0], clave: 'mercado|M3', entidad: 'M3' }, { ...BLOQUE.filas[1], clave: 'marca|Marca B|participacion', entidad: 'Marca B' }],
        });
        render(<PlaneacionPage />);
        const total = () => screen.getByTestId('planeacion-cuadricula').textContent?.includes('Total línea');

        expect(await screen.findByTestId('celda-mercado-m1-1')).toBeInTheDocument();
        expect(screen.queryByTestId('celda-mercado-m3-1')).not.toBeInTheDocument();
        expect(total()).toBe(true);

        await userEvent.selectOptions(screen.getByTestId('contexto-mercado'), '');
        expect(screen.getByTestId('contexto-marca')).toHaveValue('');
        expect(await screen.findByTestId('celda-mercado-m3-1')).toBeInTheDocument();
        expect(screen.getByTestId('celda-marca-marca-b-participacion-1')).toBeInTheDocument();
        expect(total()).toBe(true);
    });

    it('CA-01-05 con todas las líneas usa la del mercado y sin mercado pide elegir', async () => {
        render(<PlaneacionPage />);
        await userEvent.selectOptions(await screen.findByTestId('contexto-linea'), '');
        expect(screen.getByTestId('planeacion-sin-linea')).toBeInTheDocument();
        expect(screen.queryByTestId('planeacion-cuadricula')).not.toBeInTheDocument();

        await userEvent.selectOptions(screen.getByTestId('contexto-mercado'), 'M2');
        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.objectContaining({ linea: 'Vitaminas' }), []));
        expect(screen.queryByTestId('planeacion-sin-linea')).not.toBeInTheDocument();
    });
});
