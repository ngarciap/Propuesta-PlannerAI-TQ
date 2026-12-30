import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BarraVoz } from '../../../components/Layout/BarraVoz';
import { BotonAsistente } from '../../../components/Layout/BotonAsistente';
import { planeacionService } from '../services/PlaneacionService';
import type { Encargo, Navegacion } from '../types/planeacion.types';
import { AsistenteProvider } from './AsistenteContext';
import { BLOQUE, CONTEXTOS, GRAFICO, RESPUESTA } from './datosDePrueba';
import { PanelAsistente } from './PanelAsistente';
import PlaneacionPage from './PlaneacionPage';
import { PlanesProvider } from './PlanesContext';
import { AvisoAlSalir } from './SinGuardar';
import { usePlanes } from './usePlanes';
import { useConversacion } from './useConversacion';
import type { Reconocimiento } from './useVoz';

const creados: Reconocimiento[] = [];
const ultimo = () => creados[creados.length - 1];
class ReconocimientoFalso implements Reconocimiento {
    lang = ''; interimResults = false; continuous = false;
    onresult: Reconocimiento['onresult'] = null;
    onerror: Reconocimiento['onerror'] = null;
    onend: Reconocimiento['onend'] = null;
    start = vi.fn();
    stop = vi.fn(() => this.onend?.());
    constructor() { creados.push(this); }
}

function Marco() {
    const { aviso, ...voz } = useConversacion();
    return (
        <>
            <BotonAsistente abierto={false} alternar={() => {}} voz={voz} />
            <BarraVoz voz={voz} panelAbierto={false} onVerChat={() => {}} />
            <PanelAsistente onCerrar={() => {}} conversando={voz.conversando} />
            <Outlet />
            {aviso}
        </>
    );
}

function Viabilidad() {
    return <p data-testid="viabilidad">{usePlanes().cambios} cambio</p>;
}

async function montar(ruta = '/planeacion') {
    const router = createMemoryRouter([{
        path: '/',
        element: <PlanesProvider><AsistenteProvider><AvisoAlSalir /><Marco /></AsistenteProvider></PlanesProvider>,
        children: [
            { index: true, element: <p>inicio</p> },
            { path: 'planeacion', element: <PlaneacionPage /> },
            { path: 'viabilidad', element: <Viabilidad /> },
            { path: 'informes', element: <p data-testid="informes">informes</p> },
        ],
    }], { initialEntries: [ruta] });
    await act(async () => { render(<RouterProvider router={router} />); });
}

describe('conversación', () => {
    const hablado: { text: string; onend: (() => void) | null }[] = [];
    const dice = (transcript: string) => act(() => {
        ultimo().onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript } }] });
        ultimo().onend!();
    });

    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([]);
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue(CONTEXTOS);
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'tablero').mockResolvedValue(GRAFICO);
        creados.length = 0;
        window.webkitSpeechRecognition = ReconocimientoFalso;
        hablado.length = 0;
        vi.stubGlobal('speechSynthesis', { speak: (f: { text: string; onend: (() => void) | null }) => hablado.push(f), cancel: vi.fn() });
        vi.stubGlobal('SpeechSynthesisUtterance', class {
            text: string; lang = ''; voice = null; onend: (() => void) | null = null; onerror: (() => void) | null = null;
            constructor(text: string) { this.text = text; }
        });
    });

    it('rn_105 al callar envía lo dicho, lee la respuesta y vuelve a escuchar', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('cómo está el mercado');

        await waitFor(() => expect(mensaje).toHaveBeenCalledWith(expect.anything(), [], 'cómo está el mercado', expect.objectContaining({ voz: { pantalla: '/planeacion', seleccion: CONTEXTOS.inicial } })));
        expect(await screen.findByTestId('asistente-mensaje-0')).toHaveTextContent('cómo está el mercado');
        await waitFor(() => expect(hablado[0]?.text).toBe(RESPUESTA.texto));
        expect(creados).toHaveLength(1);
        expect(screen.getByTestId('voz-interrumpir')).toBeInTheDocument();
        act(() => hablado[0].onend!());
        expect(creados).toHaveLength(2);
        expect(ultimo().start).toHaveBeenCalled();
    });

    it('rn_105 interrumpir corta la lectura y vuelve a escuchar', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('hola');
        await userEvent.click(await screen.findByTestId('voz-interrumpir'));

        expect(creados).toHaveLength(2);
        expect(screen.queryByTestId('voz-interrumpir')).not.toBeInTheDocument();
        act(() => hablado[0].onend!());
        expect(creados).toHaveLength(2);
    });

    it('rn_105 el botón termina la conversación y no vuelve a escuchar', async () => {
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));

        expect(ultimo().stop).toHaveBeenCalled();
        expect(screen.getByTestId('layout-header-asistente-hablar')).toHaveAttribute('aria-pressed', 'false');
        expect(creados).toHaveLength(1);
    });

    it('rn_105 tras dos escuchas seguidas sin voz termina sola', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje');
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        act(() => ultimo().onend!());
        expect(creados).toHaveLength(2);
        act(() => ultimo().onend!());

        expect(screen.getByTestId('layout-header-asistente-hablar')).toHaveAttribute('aria-pressed', 'false');
        expect(creados).toHaveLength(2);
        expect(mensaje).not.toHaveBeenCalled();
    });

    it('rn_105 sin permiso de micrófono termina y lo explica', async () => {
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        act(() => {
            ultimo().onerror!({ error: 'not-allowed' });
            ultimo().onend!();
        });

        expect(screen.getByTestId('voz-estado')).toHaveTextContent('permiso para usar el micrófono');
        expect(screen.getByTestId('layout-header-asistente-hablar')).toHaveAttribute('aria-pressed', 'false');
    });

    it('RN-143 la conversación se ve en la barra sin abrir el panel y también queda en el chat', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
        await montar();
        expect(screen.queryByTestId('voz-barra')).not.toBeInTheDocument();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        expect(screen.getByTestId('voz-estado')).toHaveTextContent('Escuchando');
        await dice('cómo está el mercado');

        await waitFor(() => expect(screen.getByTestId('voz-respuesta')).toHaveTextContent(RESPUESTA.texto));
        expect(screen.getByTestId('voz-oido')).toHaveTextContent('cómo está el mercado');
        expect(screen.getByTestId('asistente-mensaje-0')).toHaveTextContent('cómo está el mercado');
        await userEvent.click(screen.getByTestId('voz-terminar'));
        expect(screen.queryByTestId('voz-barra')).not.toBeInTheDocument();
    });

    const responde = (navegacion: Navegacion) =>
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ texto: 'Abro la pantalla.', acciones: [], propuesta: null, viabilidad: null, graficos: [], navegacion });

    it('RN-139 RN-142 desde Inicio, sin plan abierto, abre la pantalla con los filtros y sigue escuchando', async () => {
        const mensaje = responde({ pantalla: '/planeacion', filtros: { linea: 'Vitaminas', mercado: 'M2', marca: null, ano: 2026 } });
        await montar('/');
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('abre la tabla de vitaminas de 2026');

        await waitFor(() => expect(screen.getByTestId('contexto-mercado')).toHaveValue('M2'));
        expect(mensaje).toHaveBeenCalledWith(null, [], expect.any(String), expect.objectContaining({ voz: { pantalla: '/', seleccion: null } }));
        expect(planeacionService.calcular).toHaveBeenLastCalledWith({ pais: 'Colombia', linea: 'Vitaminas', tipo_venta: 'Comercial', ano: 2026 }, []);
        await waitFor(() => expect(hablado).toHaveLength(1));
        act(() => hablado[0].onend!());
        expect(creados).toHaveLength(2);
    });

    it.each([
        ['un filtro', { pantalla: null, filtros: { linea: 'Vitaminas', mercado: null, marca: null } }, 'contexto-linea'],
        ['otra pantalla', { pantalla: '/informes', filtros: {} }, 'informes'],
        ['otra pantalla y un filtro', { pantalla: '/informes', filtros: { linea: 'Vitaminas' } }, 'informes'],
    ] as [string, Navegacion, string][])('RN-141 con cambios sin guardar, pedir %s espera a que el Planner confirme en pantalla', async (_, navegacion, destino) => {
        responde(navegacion);
        await montar();
        await userEvent.click(await screen.findByTestId('celda-mercado-m1-2'));
        await userEvent.type(screen.getByTestId('celda-mercado-m1-2-input'), '9{Enter}');
        await waitFor(() => expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)'));
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('cambia');

        expect(await screen.findByTestId('sin-guardar')).toBeInTheDocument();
        await waitFor(() => expect(hablado[0]?.text).toContain('confirme en la pantalla'));
        expect(screen.getByTestId('contexto-linea')).toHaveValue('Analgésicos');
        expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)');

        await userEvent.click(screen.getByTestId('sin-guardar-confirm-button'));
        expect(await screen.findByTestId(destino)).toBeInTheDocument();
        expect(screen.queryByTestId('sin-guardar')).not.toBeInTheDocument();
        if (destino === 'contexto-linea') expect(screen.getByTestId(destino)).toHaveValue('Vitaminas');
    });

    it('RN-157 la viabilidad del plan que se ve abre su pantalla sin preguntar por los cambios sin guardar', async () => {
        const { pais, tipo_venta, linea } = CONTEXTOS.inicial;
        responde({ pantalla: '/viabilidad', filtros: { pais, tipo_venta, linea, mercado: 'M1', marca: null } });
        await montar();
        await userEvent.click(await screen.findByTestId('celda-mercado-m1-2'));
        await userEvent.type(screen.getByTestId('celda-mercado-m1-2-input'), '9{Enter}');
        await waitFor(() => expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)'));
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('evalúa la viabilidad');

        expect(await screen.findByTestId('viabilidad')).toHaveTextContent('1 cambio');
        expect(screen.queryByTestId('sin-guardar')).not.toBeInTheDocument();
    });

    it('RN-144 elige el dashboard y lleva la pantalla a él, y vuelve a la cuadrícula', async () => {
        const vistas: string[] = [];
        Element.prototype.scrollIntoView = function (this: Element) { vistas.push(this.getAttribute('data-testid') ?? ''); };
        const mensaje = responde({ pantalla: null, filtros: {}, dashboard: 'inventario', entidad: 'Marca A' });
        await montar();
        await screen.findByTestId('planeacion-dashboards');
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('muestra el inventario de la marca A');

        await waitFor(() => expect(screen.getByTestId('dashboards-vista')).toHaveValue('inventario'));
        expect(screen.getByTestId('dashboards-entidad')).toHaveValue('Marca A');
        await waitFor(() => expect(vistas).toEqual(['planeacion-dashboards']));

        mensaje.mockResolvedValue({ texto: 'Vuelvo a la cuadrícula.', acciones: [], propuesta: null, viabilidad: null, graficos: [], navegacion: { pantalla: null, filtros: {}, dashboard: 'cuadricula' } });
        await waitFor(() => expect(hablado).toHaveLength(1));
        act(() => hablado[0].onend!());
        await dice('vuelve a la cuadrícula');
        await waitFor(() => expect(vistas).toEqual(['planeacion-dashboards', 'planeacion-cuadricula']));
        expect(screen.getByTestId('dashboards-vista')).toHaveValue('inventario');
    });

    describe('RN-146 una orden que navega y además pide algo del plan', () => {
        const RESTO: Encargo[] = [{ agente: 'planificador', parte: 'pon marzo en 500', continua: false }];
        const VITAMINAS = { pantalla: '/planeacion', filtros: { linea: 'Vitaminas', mercado: 'M2', marca: null } };
        const orden = 've a vitaminas y pon marzo en 500';
        const vacia = { acciones: [], propuesta: null, viabilidad: null, graficos: [] };
        const mixta = () => vi.spyOn(planeacionService, 'mensaje')
            .mockResolvedValueOnce({ ...vacia, texto: 'Abro Tabla.', navegacion: VITAMINAS, pendiente: RESTO })
            .mockResolvedValueOnce({ ...RESPUESTA, texto: 'Marzo 500.' });
        const pedirla = async () => {
            await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
            await dice(orden);
        };
        const digitar = async () => {
            await userEvent.click(await screen.findByTestId('celda-mercado-m1-2'));
            await userEvent.type(screen.getByTestId('celda-mercado-m1-2-input'), '9{Enter}');
            await waitFor(() => expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)'));
        };

        it('carga el plan, hace el resto en él y lee las dos respuestas juntas', async () => {
            const mensaje = mixta();
            await montar('/');
            await pedirla();

            await waitFor(() => expect(hablado.map((h) => h.text)).toEqual(['Abro Tabla. Marzo 500.']));
            expect(mensaje).toHaveBeenLastCalledWith(expect.objectContaining({ linea: 'Vitaminas' }), [], orden, expect.objectContaining({ encargos: RESTO, mercado: 'M2' }));
            expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.objectContaining({ linea: 'Vitaminas' }), RESPUESTA.propuesta!.operaciones);
            expect(screen.getByTestId('asistente-mensaje-0')).toHaveTextContent(orden);
            expect(screen.getByTestId('asistente-mensaje-2')).toHaveTextContent('Marzo 500.');
        });

        it('si el Planner cancela el cambio de filtro, no hace el resto', async () => {
            const mensaje = mixta();
            await montar();
            await digitar();
            await pedirla();
            await userEvent.click(await screen.findByTestId('sin-guardar-cancel-button'));

            await waitFor(() => expect(hablado[0]?.text).toContain('confirme en la pantalla'));
            expect(mensaje).toHaveBeenCalledTimes(1);
            expect(screen.getByTestId('contexto-linea')).toHaveValue('Analgésicos');
            expect(screen.getByTestId('planeacion-guardar')).toHaveTextContent('Guardar (1)');
        });

        it('si el Planner acepta descartar, hace el resto en el plan nuevo', async () => {
            const mensaje = mixta();
            await montar();
            await digitar();
            await pedirla();
            await userEvent.click(await screen.findByTestId('sin-guardar-confirm-button'));

            await waitFor(() => expect(mensaje).toHaveBeenCalledTimes(2));
            expect(mensaje).toHaveBeenLastCalledWith(expect.objectContaining({ linea: 'Vitaminas' }), [], orden, expect.objectContaining({ encargos: RESTO }));
            await waitFor(() => expect(screen.getByTestId('voz-respuesta')).toHaveTextContent('Abro Tabla. Marzo 500.'));
        });

        it('si la pantalla no llega a cargar, lo dice y no hace el resto', async () => {
            const mensaje = vi.spyOn(planeacionService, 'mensaje')
                .mockResolvedValue({ ...vacia, texto: 'Abro.', navegacion: { ...VITAMINAS, pantalla: '/informes' }, pendiente: RESTO });
            await montar();
            await screen.findByTestId('planeacion-dashboards');
            await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
            vi.useFakeTimers();
            try {
                await dice(orden);
                await act(() => vi.advanceTimersByTimeAsync(100));
                expect(screen.getByTestId('voz-estado')).toHaveTextContent('Pensando');
                await act(() => vi.advanceTimersByTimeAsync(15_000));
            } finally {
                vi.useRealTimers();
            }
            expect(hablado[0].text).toBe('Abro. No pude hacer el resto de la petición.');
            expect(mensaje).toHaveBeenCalledTimes(1);
        });
    });

    it('RN-143 si no hay respuesta lo dice y la barra se puede cerrar', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockRejectedValue(new Error('caído'));
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-asistente-hablar'));
        await dice('hola');

        await waitFor(() => expect(screen.getByTestId('voz-estado')).toHaveTextContent('No pude responderle'));
        await userEvent.click(screen.getByTestId('voz-cerrar'));
        expect(screen.queryByTestId('voz-barra')).not.toBeInTheDocument();
    });

    it('RN-143 sin soporte del navegador «Hablar» queda deshabilitado y explica por qué', async () => {
        delete window.webkitSpeechRecognition;
        await montar();

        expect(screen.getByTestId('layout-header-asistente-hablar')).toBeDisabled();
        expect(screen.getByTestId('layout-header-asistente-hablar')).toHaveAttribute('title', expect.stringContaining('Chrome o Edge'));
    });
});
