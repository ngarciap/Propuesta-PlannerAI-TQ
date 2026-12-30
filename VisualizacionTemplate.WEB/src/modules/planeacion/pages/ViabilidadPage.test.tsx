import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { ColumnaSoMovil, EvaluacionViabilidad, Medida, SoMovil } from '../types/planeacion.types';
import { CONTEXTOS, GRAFICA_DE_PRUEBA } from './datosDePrueba';
import ViabilidadPage from './ViabilidadPage';

const medida = (variable: Medida['variable'], nombre: string, valor: number, semaforo: Medida['semaforo']): Medida =>
    ({ variable, nombre, valor, minimo: 0.02, maximo: 0.05, semaforo, datos: [{ nombre: '2025', valor: 0.04 }] });
const EVALUACION: EvaluacionViabilidad = {
    ano: 2026, mes_corte: 10, linea_del_mercado: 'Analgésicos', mercados: ['M1'], marcas: ['Marca A'],
    veredicto: 'con_reservas', conclusion: 'El plan 2027 de Marca A en M1 es viable con reservas.',
    componentes: [{
        clave: 'crecimiento', titulo: 'Crecimiento', semaforo: 'rojo', lectura: 'El mercado crece 9,0 %.', margen: 0.03,
        medidas: [medida('mercado', 'Año', 0.09, 'rojo')],
    }, {
        clave: 'ritmos', titulo: 'Ritmos trimestrales', semaforo: 'verde', lectura: 'El ritmo está en su rango.', margen: 0.05,
        medidas: [{ ...medida('mercado', 'Trimestre 1', 1.12, 'verde'), promedio: 1.1, diferencia: 0.02 }, medida('evacuacion', 'Trimestre 1', 1.15, null)],
    }, {
        clave: 'mensualizacion', titulo: 'Mensualización', semaforo: 'amarillo', lectura: 'Marzo pesa 9,1 %.', margen: 0.005,
        medidas: [medida('mercado', 'Enero', 0.03, 'verde'), medida('mercado', 'Marzo', 0.091, 'amarillo')],
    }],
    forecast: [{ variable: 'mercado', diferencia: 100, porcentaje: 0.1 }, { variable: 'evacuacion', diferencia: 20, porcentaje: 0.05 }],
    forecast_mensual: [0.3, ...Array(11).fill(0)], tendencias: { corto_plazo: -0.02, largo_plazo: 0 },
};
const SIN_MERCADO: EvaluacionViabilidad = {
    ...EVALUACION, veredicto: null, conclusion: 'Filtre un mercado para evaluar la viabilidad de su plan.', componentes: [], forecast: [], forecast_mensual: [], tendencias: null, marcas: [],
};
const columna = (clave: string, valor: number, comparar_con: string | null = null): ColumnaSoMovil => ({
    clave, tipo: 'cifra', titulo: clave, subtitulo: '', valores: Array(12).fill(valor), comparar_con, base: null, referencia: null, editable: true, historica: false,
});
const SO_MOVIL: SoMovil = {
    ano: 2026, mes_corte: 10, escenario: 'PPTO', revision_visible: 4, linea_del_mercado: 'Analgésicos', mercados: ['M1'], marcas: ['Marca A'], editable: true,
    columnas: [{ ...columna('real_2', 90, 'real_3'), historica: true }, { ...columna('real_1', 100, 'real_2'), historica: true }, columna('real_3', 80), columna('nueva_0', 110, 'real_1'), columna('nueva_1', 120, 'nueva_0')],
    evacuacion: [columna('real_1', 10), columna('nueva_1', 12)],
};
let animaciones: { el: Element; onfinish: (() => void) | null; cancel: () => void }[] = [];
const movimientoReducido = () => vi.stubGlobal('matchMedia', () => ({ matches: true }));
const terminarRecorrido = async () => {
    await act(async () => animaciones.find((a) => a.onfinish)!.onfinish!());
    await act(async () => animaciones.at(-1)!.onfinish!());
};
const montar = (ruta = '/viabilidad') => render(<MemoryRouter initialEntries={[ruta]}><ViabilidadPage /></MemoryRouter>);
const ultima = () => vi.mocked(planeacionService.viabilidad).mock.lastCall![0];

describe('ViabilidadPage', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue(CONTEXTOS);
        vi.spyOn(planeacionService, 'soMovil').mockResolvedValue(SO_MOVIL);
        vi.spyOn(planeacionService, 'grafica').mockResolvedValue(GRAFICA_DE_PRUEBA);
        animaciones = [];
        Element.prototype.animate = function (this: Element) {
            const animacion = { el: this, onfinish: null, cancel: vi.fn() };
            animaciones.push(animacion);
            return animacion as unknown as Animation;
        };
        vi.spyOn(planeacionService, 'viabilidad').mockImplementation(async (s) => (s.mercado ? EVALUACION : SIN_MERCADO));
    });

    afterEach(() => {
        vi.unstubAllGlobals();
        delete (Element.prototype as Partial<Element>).animate;
    });

    it('CA-12-01 muestra el veredicto, la conclusión y los datos que se tomaron', async () => {
        montar();

        expect(await screen.findByTestId('viabilidad-veredicto')).toHaveTextContent('Viable con reservas');
        expect(screen.getByTestId('viabilidad-conclusion')).toHaveTextContent(EVALUACION.conclusion);
        expect(screen.getByTestId('viabilidad-ritmos-resumen-row-Trimestre 1'))
            .toHaveTextContent('Trimestre 1' + '112,0 %' + '110,0 %' + '+2,0 pp' + 'En rango' + '115,0 %' + '2,0 % a 5,0 %' + '—' + 'Sin datos');
        expect(screen.getByTestId('viabilidad-mensualizacion')).toHaveTextContent('Marzo · mercado');
        expect(screen.getByTestId('viabilidad-mensualizacion').querySelector('ul')).not.toHaveTextContent('Enero');
    });

    it('CA-12-06 el año por año está cerrado al entrar y se abre con «Ver datos»', async () => {
        montar();
        const fila = await screen.findByTestId('viabilidad-crecimiento-tabla-row-mercado-Año');
        expect(fila).not.toBeVisible();
        await userEvent.click(screen.getByTestId('viabilidad-crecimiento-ver-datos'));

        expect(fila).toBeVisible();
        expect(fila).toHaveTextContent('Mercado' + 'Año' + '9,0 %' + '2,0 % a 5,0 %' + 'Muy por fuera' + '4,0 %');
    });

    it('CA-12-07 al abrir recorre SOMóvil, lleva los ritmos a la tabla y se va', async () => {
        montar();
        const recorrido = await screen.findByTestId('viabilidad-recorrido');
        expect(recorrido).toHaveTextContent('SOMóvil › Mercado › Ritmos históricos trimestrales, promedio de 5 años sin atípicos y su plan en Nueva Proyección 2027');
        const caja = { x: 10, y: 10, top: 10, bottom: 30, width: 50, height: 20 } as DOMRect;
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(caja);
        await act(async () => animaciones.find((a) => a.onfinish)!.onfinish!());

        const cifras = animaciones.filter((a) => a.el.tagName === 'SPAN' && a.el.classList.contains('fixed')).map((a) => a.el.textContent);
        expect(cifras).toEqual(['111,8%', '109,1%']);
        await act(async () => animaciones.at(-1)!.onfinish!());
        expect(screen.queryByTestId('viabilidad-recorrido')).not.toBeInTheDocument();
    });

    it.each([
        ['un clic', () => userEvent.click(screen.getByTestId('viabilidad-recorrido'))],
        ['Esc', () => userEvent.keyboard('{Escape}')],
        ['«Saltar»', () => userEvent.click(screen.getByTestId('viabilidad-recorrido-saltar'))],
    ])('CA-12-07 el recorrido se salta con %s y no vuelve al cambiar un filtro', async (_, saltar) => {
        montar();
        await screen.findByTestId('viabilidad-recorrido');
        await saltar();
        expect(screen.queryByTestId('viabilidad-recorrido')).not.toBeInTheDocument();

        await userEvent.selectOptions(screen.getByTestId('viabilidad-marca'), '');
        await waitFor(() => expect(vi.mocked(planeacionService.soMovil).mock.lastCall![0].marca).toBeNull());
        await screen.findByTestId('viabilidad-ritmos-recorrer');
        expect(screen.queryByTestId('viabilidad-recorrido')).not.toBeInTheDocument();
    });

    it('CA-12-07 cambiar un filtro durante el recorrido lo termina', async () => {
        montar();
        await screen.findByTestId('viabilidad-recorrido');
        await userEvent.selectOptions(screen.getByTestId('viabilidad-marca'), '');

        await waitFor(() => expect(screen.queryByTestId('viabilidad-recorrido')).not.toBeInTheDocument());
    });

    it('CA-12-08 «Ver en SOMóvil» lleva a las celdas del componente', async () => {
        montar();
        await screen.findByTestId('viabilidad-recorrido');
        await terminarRecorrido();
        await userEvent.click(screen.getByTestId('viabilidad-mensualizacion-recorrer'));

        expect(screen.getByTestId('viabilidad-recorrido-rotulo')).toHaveTextContent('Marzo, que se divide por el total del año');
    });

    it('CA-12-09 con el movimiento reducido no hay recorrido al abrir y «Ver en SOMóvil» queda fijo', async () => {
        movimientoReducido();
        montar();
        await userEvent.click(await screen.findByTestId('viabilidad-crecimiento-recorrer'));

        expect(screen.getByTestId('viabilidad-recorrido')).toBeInTheDocument();
        expect(animaciones).toEqual([]);
    });

    it('CA-12-10 compara el mercado con el forecast y las tendencias en la gráfica', async () => {
        montar();

        expect(await screen.findByTestId('viabilidad-forecast-frase')).toHaveTextContent(
            'En 2027 su plan de mercado queda 10,0 % por encima del forecast, 2,0 % por debajo de la tendencia de corto plazo e igual a la tendencia de largo plazo.');
        expect(screen.getByTestId('viabilidad-forecast-otras')).toHaveTextContent('evacuación +20 (+5,0 %).');
        expect(await screen.findByTestId('viabilidad-grafica')).toBeInTheDocument();
        expect(screen.getByTestId('viabilidad-abrir-grafica')).toHaveAttribute('href', '/grafica');
    });

    it('si SOMóvil o la Gráfica no cargan, el veredicto y los componentes se ven y se avisa', async () => {
        vi.mocked(planeacionService.soMovil).mockRejectedValue(new Error('sin SOMóvil'));
        vi.mocked(planeacionService.grafica).mockRejectedValue(new Error('sin gráfica'));
        montar();

        expect(await screen.findByTestId('viabilidad-somovil-error')).toHaveTextContent('sin SOMóvil');
        expect(await screen.findByTestId('viabilidad-grafica-error')).toHaveTextContent('sin gráfica');
        expect(screen.getByTestId('viabilidad-veredicto')).toBeInTheDocument();
        expect(screen.getByTestId('viabilidad-ritmos-resumen')).toBeInTheDocument();
        expect(screen.queryByTestId('viabilidad-ritmos-recorrer')).not.toBeInTheDocument();
    });

    it('CA-12-03 sin mercado pide filtrarlo y no muestra veredicto', async () => {
        montar();
        await userEvent.selectOptions(await screen.findByTestId('viabilidad-mercado'), '');

        await waitFor(() => expect(screen.getByTestId('viabilidad-conclusion')).toHaveTextContent('Filtre un mercado'));
        expect(screen.queryByTestId('viabilidad-veredicto')).not.toBeInTheDocument();
        expect(screen.queryByTestId('planeacion-viabilidad-forecast')).not.toBeInTheDocument();
    });

    it('CA-12-04 evalúa el supuesto de la dirección y al quitarlo evalúa el plan', async () => {
        montar('/viabilidad?marca=Marca+A&participacion=17.5');
        await userEvent.click(await screen.findByTestId('viabilidad-quitar-supuesto'));

        expect(vi.mocked(planeacionService.viabilidad).mock.calls[0][0].participacion).toBe(0.175);
        const [plan] = vi.mocked(planeacionService.grafica).mock.calls[0][0].planes;
        expect(plan.contexto).toEqual({ pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 });
        expect(plan.operaciones).toEqual([expect.objectContaining({ variable: 'participacion', entidad: 'Marca A', valores: expect.objectContaining({ 1: 0.175, 12: 0.175 }) })]);
        await waitFor(() => expect(ultima().participacion).toBeUndefined());
        await waitFor(() => expect(vi.mocked(planeacionService.grafica).mock.lastCall![0].planes).toEqual([]));
        expect(screen.queryByTestId('viabilidad-quitar-supuesto')).not.toBeInTheDocument();
    });

    it.each(['marca=Marca+Z&participacion=18', 'marca=Marca+A&participacion=abc', 'marca=Marca+A&participacion=180'])('ignora un supuesto de otra marca o inválido: %s', async (consulta) => {
        montar(`/viabilidad?${consulta}`);
        await screen.findByTestId('viabilidad-veredicto');

        expect(ultima().participacion).toBeUndefined();
    });

    it('si el servidor rechaza la evaluación muestra el motivo', async () => {
        vi.mocked(planeacionService.viabilidad).mockRejectedValue(new Error('Las marcas TQ suman 115 %.'));
        montar('/viabilidad?marca=Marca+A&participacion=95');
        await waitFor(() => expect(planeacionService.viabilidad).toHaveBeenCalled());

        expect(await screen.findByTestId('viabilidad-error')).toHaveTextContent('suman 115 %');
    });
});
