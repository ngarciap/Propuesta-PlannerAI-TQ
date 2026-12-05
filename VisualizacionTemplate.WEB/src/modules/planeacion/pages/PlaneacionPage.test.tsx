import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, EspecificacionGrafico, Fila, RespuestaAsistente } from '../types/planeacion.types';
import PlaneacionPage from './PlaneacionPage';

const TOTALES = { T1: 300, T2: 300, T3: 300, T4: 300, resto: 1200, ano: 1200 };
const fila = (clave: string, tipo: Fila['tipo'], entidad: string, variable: Fila['variable'], valor: number): Fila => ({
    clave, tipo, entidad, variable, valores: Array(12).fill(valor), estados: Array(12).fill('calculado'), totales: TOTALES,
});
const BLOQUE: Bloque = {
    meses: Array.from({ length: 12 }, (_, i) => `2027-${String(i + 1).padStart(2, '0')}`),
    cerrados: Array(12).fill(false),
    marcas: { 'Marca A': 'M1' },
    modos: { 'Marca A': Array(12).fill('evacuacion') },
    filas: [
        fila('mercado|M1', 'mercado', 'M1', 'mercado', 1000),
        fila('marca|Marca A|participacion', 'marca', 'Marca A', 'participacion', 0.1),
        fila('marca|Marca A|evacuacion', 'marca', 'Marca A', 'evacuacion', 100),
        fila('linea|evacuacion', 'linea', 'Total línea', 'evacuacion', 100),
    ],
    alertas: [],
};
const GRAFICO: EspecificacionGrafico = {
    vista: 'plan_vs_forecast', titulo: 'Plan vs. forecast', tipo: 'combinado', categorias: BLOQUE.meses, formato: 'unidades',
    fuente: 'Mercados TQ sintético · corte 2026-10', series: [],
};
const RESPUESTA: RespuestaAsistente = {
    texto: 'Preparé la propuesta.',
    viabilidad: { semaforo: 'verde', propuesta: 0.15, techo: 0.16, maximo_historico: 0.18, ganancia_competidores: 0.02 },
    graficos: [],
    propuesta: {
        titulo: 'Participación 2027 de Marca A en 15,0 %',
        razonamiento: 'Luce alcanzable.',
        operaciones: [{ tipo: 'fijar_restriccion', variable: 'participacion', entidad: 'Marca A', periodo: 'ano', valor: 0.15, metodo: 'estacionalidad' }],
        simulacion: { valida: true, errores: [], impactos: [{ entidad: 'Marca A', variable: 'evacuacion', antes: [], despues: [], total_antes: 1200, total_despues: 1800 }] },
    },
};

describe('PlaneacionPage', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue({ paises: ['Colombia'], lineas: ['Analgésicos'], tipos_venta: ['Comercial'], anos: [2026, 2027] });
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'tablero').mockResolvedValue(GRAFICO);
    });

    it('carga el plan del último año disponible con la cuadrícula, el asistente y los dashboards', async () => {
        render(<PlaneacionPage />);

        expect(await screen.findByTestId('planeacion-cuadricula')).toBeInTheDocument();
        expect(planeacionService.calcular).toHaveBeenCalledWith({ pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 }, []);
        expect(screen.getByTestId('celda-marca-marca-a-participacion-1')).toHaveTextContent('10,0 %');
        expect(screen.getByTestId('planeacion-asistente')).toBeInTheDocument();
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

    it('rn_54 la propuesta del asistente se aprueba y queda aplicada; luego se puede revertir', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue(RESPUESTA);
        render(<PlaneacionPage />);
        await userEvent.type(await screen.findByTestId('asistente-entrada'), 'fija la participación de Marca A en 15 %');
        await userEvent.click(screen.getByTestId('asistente-enviar'));

        const tarjeta = await screen.findByTestId('propuesta-1');
        expect(within(tarjeta).getByTestId('propuesta-1-impactos')).toHaveTextContent('1.800');
        expect(screen.getByTestId('asistente-viabilidad')).toHaveTextContent('verde');
        expect(planeacionService.calcular).toHaveBeenCalledTimes(1);

        await userEvent.click(within(tarjeta).getByTestId('propuesta-1-aprobar'));
        await waitFor(() => expect(tarjeta).toHaveAttribute('data-estado-propuesta', 'aplicada'));
        expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), RESPUESTA.propuesta!.operaciones);

        await userEvent.click(within(tarjeta).getByTestId('propuesta-1-revertir'));
        await waitFor(() => expect(tarjeta).toHaveAttribute('data-estado-propuesta', 'revertida'));
        expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), []);
    });

    it('rn_26 una propuesta simulada sobre un plan que cambió se vuelve a simular antes de aprobar', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue(RESPUESTA);
        const simular = vi.spyOn(planeacionService, 'simular').mockResolvedValue(RESPUESTA.propuesta!.simulacion);
        render(<PlaneacionPage />);
        await userEvent.type(await screen.findByTestId('asistente-entrada'), 'propuesta');
        await userEvent.click(screen.getByTestId('asistente-enviar'));
        await screen.findByTestId('propuesta-1');

        await userEvent.click(screen.getByTestId('celda-mercado-m1-2'));
        await userEvent.type(screen.getByTestId('celda-mercado-m1-2-input'), '9{Enter}');
        await waitFor(() => expect(screen.getByTestId('planeacion-cambios')).toHaveTextContent('1 cambio(s)'));
        await userEvent.click(screen.getByTestId('propuesta-1-aprobar'));

        expect(simular).toHaveBeenCalled();
        expect(await screen.findByTestId('planeacion-error')).toHaveTextContent('El plan cambió');
        expect(screen.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'pendiente');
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

    it('rn_59 y rn_60 cambia de vista, elige la marca y fija un gráfico del asistente', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null, viabilidad: null, graficos: [GRAFICO] });
        render(<PlaneacionPage />);
        await userEvent.selectOptions(await screen.findByTestId('dashboards-vista'), 'inventario');

        await waitFor(() => expect(planeacionService.tablero).toHaveBeenLastCalledWith(expect.anything(), [], 'inventario', 'Marca A'));
        expect(screen.getByTestId('dashboards-entidad')).toHaveValue('Marca A');

        await userEvent.click(screen.getByTestId('asistente-sugerencia-0'));
        await userEvent.click(await screen.findByTestId('asistente-fijar-plan_vs_forecast'));
        expect(screen.getByTestId('dashboards-fijado-0')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('dashboards-quitar-0'));
        expect(screen.queryByTestId('dashboards-fijado-0')).not.toBeInTheDocument();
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
});
