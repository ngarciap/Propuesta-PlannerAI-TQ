import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { Grafica, SolicitudSoMovil } from '../types/planeacion.types';
import { GRAFICA_DE_PRUEBA } from './datosDePrueba';
import GraficaPage from './GraficaPage';

vi.mock('../../../components/Common/Chart', () => ({
    Chart: ({ option }: { option: { series: { name: string }[] } }) => <div data-testid="grafica-chart">{option.series.map((s) => s.name).join(' | ')}</div>,
}));

const EDITABLE_CON: Partial<Record<string, 'mercado' | 'marca'>> = { escenario: 'mercado', obj_escenario: 'marca' };

function responder(s: SolicitudSoMovil): Grafica {
    return {
        ...GRAFICA_DE_PRUEBA, escenario: s.escenario,
        linea_del_mercado: s.mercado && 'Analgésicos', marcas: s.mercado ? ['Marca A'] : [],
        filas: GRAFICA_DE_PRUEBA.filas.map((f) => ({ ...f, editable: !!EDITABLE_CON[f.grupo] && !!s[EDITABLE_CON[f.grupo]!] })),
    };
}

const ultima = () => vi.mocked(planeacionService.grafica).mock.lastCall![0];

async function filtrar(marca = true) {
    render(<GraficaPage />);
    const lista = await screen.findByTestId('grafica-marca');
    if (!marca) await userEvent.selectOptions(lista, '');
    await waitFor(() => expect(ultima()).toMatchObject({ mercado: 'Dolor y fiebre', marca: marca ? 'Marca A' : null }));
}

async function digitar(testId: string, texto: string) {
    await userEvent.click(await screen.findByTestId(testId));
    const input = await screen.findByTestId(`${testId}-input`);
    await userEvent.clear(input);
    await userEvent.type(input, `${texto}{Enter}`);
}

describe('GraficaPage', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue({
            paises: ['Colombia', 'Ecuador'], lineas: ['Analgésicos'], tipos_venta: ['Comercial'], anos: [2026, 2027], mercados: [{ pais: 'Colombia', linea: 'Analgésicos', nombre: 'Dolor y fiebre', marcas: ['Marca A'] }],
            inicial: { pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'Dolor y fiebre', marca: 'Marca A' },
        });
        vi.spyOn(planeacionService, 'grafica').mockImplementation(async (s) => responder(s));
    });

    it('CA-11-09 CA-11-10 abre con el escenario PPTO, el primer mercado y su primera marca, y muestra la tabla con el formato de la gráfica', async () => {
        render(<GraficaPage />);

        expect(await screen.findByTestId('grafica-escenario')).toHaveValue('PPTO');
        expect(vi.mocked(planeacionService.grafica).mock.calls[0][0]).toMatchObject({ escenario: 'PPTO', mercado: 'Dolor y fiebre', marca: 'Marca A' });
        expect(screen.getByTestId('grafica-tabla')).not.toHaveTextContent(/evac/i);
        expect(screen.getByTestId('grafica-real-2025-07')).toHaveTextContent('45,0');
        expect(screen.getByTestId('grafica-real-2026-11')).toBeEmptyDOMElement();
        expect(screen.getByTestId('grafica-marca-a-2026-10')).toHaveTextContent('10,0');
        expect(screen.getByTestId('grafica-total-ano')).toHaveTextContent('Año 2026 (COP M Mill) 540,0');
        expect(screen.getByText('Cierre Mercados').parentElement).toHaveTextContent('Cierre Mercados: oct-26');
    });

    it('CA-11-04 sin mercado no se edita y con mercado solo se edita el mercado del año siguiente', async () => {
        render(<GraficaPage />);
        await userEvent.selectOptions(await screen.findByTestId('grafica-mercado'), '');
        await waitFor(() => expect(screen.getByTestId('grafica-escenario-2027-01')).not.toHaveAttribute('tabindex'));
        await userEvent.click(screen.getByTestId('grafica-escenario-2027-01'));
        expect(screen.queryByTestId('grafica-escenario-2027-01-input')).not.toBeInTheDocument();
        expect(screen.getByTestId('grafica-estado-edicion')).toHaveTextContent('Filtre un mercado para planear.');

        await userEvent.selectOptions(screen.getByTestId('grafica-mercado'), 'Dolor y fiebre');
        await waitFor(() => expect(screen.getByTestId('grafica-escenario-2027-01')).toHaveAttribute('tabindex', '0'));
        expect(screen.getByTestId('grafica-escenario-2026-12')).not.toHaveAttribute('tabindex');
        expect(screen.getByTestId('grafica-obj_escenario-2027-01')).not.toHaveAttribute('tabindex');
    });

    it.each([
        ['grafica-escenario-2027-12', '60,5', 'mercado', 'Dolor y fiebre', 12, 60_500],
        ['grafica-obj_escenario-2027-01', '25,5', 'participacion', 'Marca A', 1, 0.255],
    ] as const)('CA-11-05 digitar en %s fija la cifra en el plan del año siguiente', async (celda, texto, variable, entidad, mes, valor) => {
        await filtrar();

        await digitar(celda, texto);

        await waitFor(() => expect(ultima().planes).toHaveLength(1));
        const [plan] = ultima().planes;
        expect(plan.contexto).toEqual({ pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 });
        const [op] = plan.operaciones;
        expect(op).toMatchObject({ tipo: 'fijar_celdas', variable, entidad });
        expect(op.tipo === 'fijar_celdas' && op.valores[mes]).toBeCloseTo(valor);
        await waitFor(() => expect(screen.getByTestId(celda)).toHaveClass('bg-pending-soft'));
        expect(screen.getByTestId('grafica-guardar')).toHaveTextContent('Guardar (1)');
    });

    it('CA-11-07 una cifra negativa queda en rojo y no cambia el plan', async () => {
        await filtrar(false);

        await digitar('grafica-escenario-2027-01', '-5');

        expect(screen.getByTestId('grafica-escenario-2027-01-input')).toHaveAttribute('aria-invalid', 'true');
        expect(ultima().planes).toHaveLength(0);
    });

    it('si el motor rechaza la cifra muestra el motivo y el plan no cambia', async () => {
        await filtrar();
        vi.mocked(planeacionService.grafica).mockRejectedValueOnce(new Error('La participación no puede superar 100 %.'));

        await digitar('grafica-obj_escenario-2027-01', '120');

        expect(await screen.findByTestId('grafica-error')).toHaveTextContent('La participación no puede superar 100 %.');
        expect(screen.getByTestId('grafica-guardar')).toBeDisabled();
    });

    it('CA-11-17 Enter pasa al mes de la derecha y las flechas, a la fila de la participación', async () => {
        await filtrar();
        await userEvent.click(await screen.findByTestId('grafica-escenario-2027-01'));
        await userEvent.keyboard('60,5{Enter}');
        expect(screen.getByTestId('grafica-escenario-2027-02-input')).toHaveFocus();
        await userEvent.keyboard('61{ArrowDown}');
        expect(screen.getByTestId('grafica-obj_escenario-2027-02-input')).toHaveFocus();
        await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
        expect(screen.getByTestId('grafica-obj_escenario-2027-01-input')).toHaveFocus();

        await waitFor(() => expect(ultima().planes[0]?.operaciones).toMatchObject([{ valores: { 1: 60_500 } }, { valores: { 2: 61_000 } }]));
    });

    it('CA-11-18 copiar una celda y pegar en otra reemplaza su cifra', async () => {
        await filtrar();
        const usuario = userEvent.setup();
        await usuario.click(await screen.findByTestId('grafica-escenario-2027-01'));
        await usuario.keyboard('60,5');
        await usuario.keyboard('{Control>}a{/Control}');
        await usuario.copy();
        await usuario.keyboard('{Enter}');
        await usuario.paste();
        await usuario.keyboard('{Enter}');

        await waitFor(() => expect(ultima().planes[0]?.operaciones).toMatchObject([{ valores: { 1: 60_500 } }, { valores: { 2: 60_500 } }]));
    });

    it('CA-11-19 el botón muestra y oculta el forecast en la gráfica y en la tabla sin consultar de nuevo', async () => {
        await filtrar();
        const boton = await screen.findByTestId('grafica-forecast');
        const consultas = vi.mocked(planeacionService.grafica).mock.calls.length;
        expect(boton).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByTestId('grafica-chart')).not.toHaveTextContent('Forecast');
        const filas = ['grafica-fila-forecast', 'grafica-fila-obj_forecast'].map((id) => screen.getByTestId(id));
        for (const f of filas) expect(f).toHaveClass('invisible');

        await userEvent.click(boton);
        expect(boton).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByTestId('grafica-chart')).toHaveTextContent('Mcdo Forecast | Marca A (Forecast)');
        for (const f of filas) expect(f).not.toHaveClass('invisible');
        expect(screen.getByTestId('grafica-forecast-2027-01')).toHaveTextContent('49,0');
        expect(screen.getByTestId('grafica-obj_forecast-2027-01')).toHaveTextContent('13,0');

        await userEvent.click(boton);
        expect(boton).toHaveAttribute('aria-pressed', 'false');
        for (const f of filas) expect(f).toHaveClass('invisible');
        expect(screen.getByTestId('grafica-chart')).toHaveTextContent('Mcdo Forecast');
        await waitFor(() => expect(screen.getByTestId('grafica-chart')).not.toHaveTextContent('Forecast'), { timeout: 2000 });
        expect(planeacionService.grafica).toHaveBeenCalledTimes(consultas);
    });
});
