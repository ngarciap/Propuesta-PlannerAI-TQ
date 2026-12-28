import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import { AsistenteProvider } from './AsistenteContext';
import { BLOQUE, GRAFICO, RESPUESTA } from './datosDePrueba';
import { PanelAsistente } from './PanelAsistente';
import PlaneacionPage from './PlaneacionPage';
import { PlanesProvider } from './PlanesContext';
import SoMovilPage from './SoMovilPage';
import type { Reconocimiento } from './useVoz';
import type { SoMovil, SolicitudSoMovil } from '../types/planeacion.types';

async function montar(pantalla = <PlaneacionPage />) {
    await act(async () => {
        render(<PlanesProvider><AsistenteProvider>{pantalla}<PanelAsistente onCerrar={() => {}} /></AsistenteProvider></PlanesProvider>);
    });
}

describe('PanelAsistente', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([]);
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue({ paises: ['Colombia'], lineas: ['Analgésicos'], tipos_venta: ['Comercial'], anos: [2026, 2027], inicial: { pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'Dolor y fiebre', marca: 'Marca A' } });
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'tablero').mockResolvedValue(GRAFICO);
    });

    it('rn_54 la propuesta del asistente se aprueba y queda aplicada; luego se puede revertir', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue(RESPUESTA);
        await montar();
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
        await montar();
        await userEvent.type(await screen.findByTestId('asistente-entrada'), 'propuesta');
        await userEvent.click(screen.getByTestId('asistente-enviar'));
        await screen.findByTestId('propuesta-1');

        await userEvent.click(screen.getByTestId('celda-mercado-m1-2'));
        await userEvent.type(screen.getByTestId('celda-mercado-m1-2-input'), '9{Enter}');
        await waitFor(() => expect(screen.getByTestId('planeacion-cambios')).toHaveTextContent('1 cambio(s)'));
        await userEvent.click(screen.getByTestId('propuesta-1-aprobar'));

        expect(simular).toHaveBeenCalled();
        expect(await screen.findByTestId('asistente-error')).toHaveTextContent('El plan cambió');
        expect(screen.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'pendiente');
    });

    it('RN-101 una propuesta de otro plan no se aprueba desde el plan de la pantalla', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue(RESPUESTA);
        await montar();
        await userEvent.type(await screen.findByTestId('asistente-entrada'), 'propuesta');
        await userEvent.click(screen.getByTestId('asistente-enviar'));
        await screen.findByTestId('propuesta-1');

        await userEvent.selectOptions(screen.getByTestId('contexto-ano'), '2026');
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2026'));
        await userEvent.click(screen.getByTestId('propuesta-1-aprobar'));

        expect(await screen.findByTestId('asistente-error')).toHaveTextContent('Esta propuesta es de otro plan');
        expect(screen.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'pendiente');
        expect(screen.getByTestId('planeacion-guardar')).toBeDisabled();
    });

    it('rn_59 y rn_60 cambia de vista, elige la marca y fija un gráfico del asistente', async () => {
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null, viabilidad: null, graficos: [GRAFICO] });
        await montar();
        await userEvent.selectOptions(await screen.findByTestId('dashboards-vista'), 'inventario');

        await waitFor(() => expect(planeacionService.tablero).toHaveBeenLastCalledWith(expect.anything(), [], 'inventario', 'Marca A'));
        expect(screen.getByTestId('dashboards-entidad')).toHaveValue('Marca A');

        await userEvent.click(screen.getByTestId('asistente-sugerencia-0'));
        await userEvent.click(await screen.findByTestId('asistente-fijar-plan_vs_forecast'));
        expect(screen.getByTestId('dashboards-fijado-0')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('dashboards-quitar-0'));
        expect(screen.queryByTestId('dashboards-fijado-0')).not.toBeInTheDocument();
    });


    it('rn_99 sin un plan abierto el chat explica qué hacer y no deja escribir', async () => {
        await montar(<p>inicio</p>);

        expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('Abra Planeación desde SOMóvil o Planeación Tabular');
        expect(screen.getByTestId('asistente-entrada')).toBeDisabled();
        expect(screen.getByTestId('asistente-microfono')).toBeDisabled();
    });

    it('rn_97 muestra qué agente respondió y trabaja sobre el plan de la pantalla', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, agente: 'participacion' });
        await montar();
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('Colombia · Analgésicos · Comercial · 2027'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'fija la participación{Enter}');

        expect(await screen.findByTestId('asistente-mensaje-1-agente')).toHaveTextContent('Participación');
        expect(mensaje).toHaveBeenCalledWith({ pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 }, [], 'fija la participación');
    });

    it('RN-133 el mensaje siguiente lleva el tema abierto; si la respuesta no lo mantiene, el que sigue ya no', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje')
            .mockResolvedValueOnce({ texto: '¿Qué variable?', agente: 'copiar_forecast', tema: 'copiar_forecast', propuesta: null, viabilidad: null, graficos: [] })
            .mockResolvedValue({ ...RESPUESTA, agente: 'copiar_forecast' });
        await montar();
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2027'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'copia el forecast{Enter}');
        expect(await screen.findByTestId('asistente-mensaje-1-agente')).toHaveTextContent('Copiar forecast');
        await userEvent.type(screen.getByTestId('asistente-entrada'), 'todas{Enter}');
        expect(await screen.findByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        expect(screen.queryByTestId('propuesta-1-aprobar')).not.toBeInTheDocument();
        expect(screen.queryByTestId('propuesta-1-impactos')).not.toBeInTheDocument();
        expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), RESPUESTA.propuesta!.operaciones);
        expect(mensaje.mock.lastCall![3]).toMatchObject({ tema: 'copiar_forecast' });

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'gracias{Enter}');
        await screen.findByTestId('propuesta-2');
        expect(mensaje.mock.lastCall![3]).toBeUndefined();
    });

    it('CA-02-01 aprobar desde SO Móvil deja la cifra pendiente en amarillo y el informe recalculado', async () => {
        const op = { tipo: 'fijar_celdas' as const, variable: 'mercado' as const, entidad: 'Dolor y fiebre', valores: { 1: 999 } };
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({
            ...RESPUESTA, propuesta: { ...RESPUESTA.propuesta!, operaciones: [op] }, viabilidad: null,
        });
        const informe = (sol: SolicitudSoMovil): SoMovil => ({
            ano: 2026, mes_corte: 10, escenario: sol.escenario, revision_visible: 4, linea_del_mercado: sol.mercado ? 'Analgésicos' : null,
            mercados: ['Dolor y fiebre'], marcas: [], evacuacion: [], editable: sol.mercado !== null,
            columnas: [{ clave: 'nueva_1', tipo: 'cifra', titulo: 'PPTO', subtitulo: '2027', valores: Array(12).fill(1), comparar_con: null, base: null, referencia: null, editable: sol.mercado !== null, historica: false }],
        });
        const soMovil = vi.spyOn(planeacionService, 'soMovil').mockImplementation((sol) => Promise.resolve(informe(sol)));
        await montar(<SoMovilPage />);
        await userEvent.selectOptions(await screen.findByTestId('somovil-mercado'), 'Dolor y fiebre');
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2027'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'fija enero en 999{Enter}');
        await userEvent.click(await screen.findByTestId('propuesta-1-aprobar'));

        await waitFor(() => expect(soMovil.mock.lastCall![0].planes[0].operaciones).toEqual([op]));
        await waitFor(() => expect(screen.getByTestId('somovil-nueva_1-m1')).toHaveClass('bg-pending-soft'));
        expect(screen.getByTestId('somovil-guardar')).toHaveTextContent('Guardar (1)');
    });

    it('rn_102 el asistente recibe el mercado filtrado y el escenario de SO Móvil, y deja de recibir el mercado al volver a «(Todos)»', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, agente: 'cifras', propuesta: null, viabilidad: null });
        const informe = (sol: SolicitudSoMovil): SoMovil => ({
            ano: 2026, mes_corte: 10, escenario: sol.escenario, revision_visible: 4, linea_del_mercado: sol.mercado ? 'Analgésicos' : null,
            mercados: ['Dolor y fiebre'], marcas: [], evacuacion: [], editable: sol.mercado !== null,
            columnas: [{ clave: 'nueva_1', tipo: 'cifra', titulo: 'PPTO', subtitulo: '2027', valores: Array(12).fill(1), comparar_con: null, base: null, referencia: null, editable: sol.mercado !== null, historica: false }],
        });
        vi.spyOn(planeacionService, 'soMovil').mockImplementation((sol) => Promise.resolve(informe(sol)));
        await montar(<SoMovilPage />);
        await userEvent.selectOptions(await screen.findByTestId('somovil-mercado'), 'Dolor y fiebre');
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2027'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'pon 5 en enero{Enter}');
        await waitFor(() => expect(mensaje).toHaveBeenCalledTimes(1));
        expect(mensaje.mock.lastCall![3]).toEqual({ mercado: 'Dolor y fiebre', escenario: 'PPTO' });

        await userEvent.selectOptions(screen.getByTestId('somovil-mercado'), '(Todos)');
        await userEvent.type(screen.getByTestId('asistente-entrada'), 'pon 6 en enero{Enter}');
        await waitFor(() => expect(mensaje).toHaveBeenCalledTimes(2));
        expect(mensaje.mock.lastCall![3]).toEqual({ mercado: null, escenario: 'PPTO' });
    });

    it('rn_104 el asistente recibe los estimados del año en curso digitados en la pantalla', async () => {
        const mensaje = vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, agente: 'cifras', propuesta: null, viabilidad: null });
        vi.spyOn(planeacionService, 'soMovil').mockImplementation((sol) => Promise.resolve({
            ano: 2026, mes_corte: 10, escenario: sol.escenario, revision_visible: 4, linea_del_mercado: 'Analgésicos',
            mercados: ['Dolor y fiebre'], marcas: [], evacuacion: [], editable: true,
            columnas: [{ clave: 'nueva_0', tipo: 'cifra', titulo: 'REAL', subtitulo: '2026', valores: Array(12).fill(1), comparar_con: null, base: null, referencia: null, editable: true, historica: false }],
        }));
        await montar(<SoMovilPage />);
        await userEvent.selectOptions(await screen.findByTestId('somovil-mercado'), 'Dolor y fiebre');
        await userEvent.click(await screen.findByTestId('somovil-nueva_0-m11'));
        await userEvent.clear(screen.getByTestId('somovil-nueva_0-m11-input'));
        await userEvent.type(screen.getByTestId('somovil-nueva_0-m11-input'), '555{Enter}');
        await waitFor(() => expect(screen.getByTestId('somovil-guardar')).toHaveTextContent('Guardar (1)'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'crezca el año 8 %{Enter}');

        await waitFor(() => expect(mensaje).toHaveBeenCalled());
        expect(mensaje.mock.lastCall![0].ano).toBe(2027);
        expect(mensaje.mock.lastCall![3]?.planes).toMatchObject([{ contexto: { ano: 2026 }, operaciones: [{ valores: { 11: 555 } }] }]);
    });

    it('rn_103 las cifras de un mercado se aplican al plan al instante, sin tabla de impacto, y se pueden revertir', async () => {
        const op = { tipo: 'fijar_celdas' as const, variable: 'mercado' as const, entidad: 'M1', valores: { 3: 1500 } };
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({
            ...RESPUESTA, agente: 'cifras', texto: 'M1: marzo 1.500. Queda pendiente hasta «Guardar».', viabilidad: null,
            propuesta: { ...RESPUESTA.propuesta!, operaciones: [op] },
        });
        await montar();
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2027'));

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'pon 1.500 en marzo para M1{Enter}');

        const tarjeta = await screen.findByTestId('propuesta-1');
        expect(tarjeta).toHaveAttribute('data-estado-propuesta', 'aplicada');
        expect(screen.queryByTestId('propuesta-1-impactos')).toBeNull();
        expect(screen.queryByTestId('propuesta-1-aprobar')).toBeNull();
        await waitFor(() => expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), [op]));

        await userEvent.click(screen.getByTestId('propuesta-1-revertir'));
        await waitFor(() => expect(tarjeta).toHaveAttribute('data-estado-propuesta', 'revertida'));
        expect(planeacionService.calcular).toHaveBeenLastCalledWith(expect.anything(), []);
    });

    it('rn_103 una instrucción de cifras inválida no se aplica: queda inválida con su motivo y el plan no cambia', async () => {
        const op = { tipo: 'fijar_celdas' as const, variable: 'mercado' as const, entidad: 'M1', valores: { 1: 1500 } };
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({
            ...RESPUESTA, agente: 'cifras', texto: 'No se pudo aplicar: enero está cerrado.', viabilidad: null,
            propuesta: { ...RESPUESTA.propuesta!, operaciones: [op], simulacion: { valida: false, errores: ['enero está cerrado.'], impactos: [] } },
        });
        await montar();
        await waitFor(() => expect(screen.getByTestId('asistente-contexto')).toHaveTextContent('2027'));
        const llamadas = vi.mocked(planeacionService.calcular).mock.calls.length;

        await userEvent.type(screen.getByTestId('asistente-entrada'), 'pon 1.500 en enero para M1{Enter}');

        expect(await screen.findByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'invalida');
        expect(screen.getByTestId('propuesta-1')).toHaveTextContent('enero está cerrado.');
        expect(planeacionService.calcular).toHaveBeenCalledTimes(llamadas);
    });

    describe('voz', () => {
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

        beforeEach(() => {
            creados.length = 0;
            window.webkitSpeechRecognition = ReconocimientoFalso;
        });

        it('rn_100 lo dictado queda escrito para revisarlo y solo se envía con Enviar', async () => {
            const mensaje = vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
            await montar();
            await waitFor(() => expect(screen.getByTestId('asistente-microfono')).toBeEnabled());

            await userEvent.click(screen.getByTestId('asistente-microfono'));
            expect(ultimo().lang).toBe('es-CO');
            expect(ultimo().start).toHaveBeenCalled();
            act(() => ultimo().onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: 'cómo está el mercado' } }] }));

            expect(screen.getByTestId('asistente-entrada')).toHaveValue('cómo está el mercado');
            expect(mensaje).not.toHaveBeenCalled();
            await userEvent.click(screen.getByTestId('asistente-enviar'));
            expect(mensaje).toHaveBeenCalledWith(expect.anything(), [], 'cómo está el mercado');
        });

        it('rn_100 con la lectura activa lee la respuesta en voz alta', async () => {
            const speak = vi.fn();
            vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
            vi.stubGlobal('SpeechSynthesisUtterance', class { lang = ''; text: string; constructor(text: string) { this.text = text; } });
            vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
            await montar();
            await waitFor(() => expect(screen.getByTestId('asistente-entrada')).toBeEnabled());

            await userEvent.click(screen.getByTestId('asistente-leer'));
            await userEvent.type(screen.getByTestId('asistente-entrada'), 'hola{Enter}');

            await waitFor(() => expect(speak).toHaveBeenCalledWith(expect.objectContaining({ text: RESPUESTA.texto, lang: 'es-CO' })));
            vi.unstubAllGlobals();
        });

        describe('conversación', () => {
            const hablado: { text: string; onend: (() => void) | null }[] = [];
            const dice = (transcript: string) => act(() => {
                ultimo().onresult!({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript } }] });
                ultimo().onend!();
            });

            beforeEach(() => {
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
                await waitFor(() => expect(screen.getByTestId('asistente-conversar')).toBeEnabled());

                await userEvent.click(screen.getByTestId('asistente-conversar'));
                await dice('cómo está el mercado');

                await waitFor(() => expect(mensaje).toHaveBeenCalledWith(expect.anything(), [], 'cómo está el mercado'));
                expect(await screen.findByTestId('asistente-mensaje-0')).toHaveTextContent('cómo está el mercado');
                await waitFor(() => expect(hablado[0]?.text).toBe(RESPUESTA.texto));
                expect(creados).toHaveLength(1);
                expect(screen.getByTestId('asistente-interrumpir')).toBeInTheDocument();
                act(() => hablado[0].onend!());
                expect(creados).toHaveLength(2);
                expect(ultimo().start).toHaveBeenCalled();
            });

            it('rn_105 interrumpir corta la lectura y vuelve a escuchar', async () => {
                vi.spyOn(planeacionService, 'mensaje').mockResolvedValue({ ...RESPUESTA, propuesta: null });
                await montar();
                await waitFor(() => expect(screen.getByTestId('asistente-conversar')).toBeEnabled());
                await userEvent.click(screen.getByTestId('asistente-conversar'));
                await dice('hola');
                await userEvent.click(await screen.findByTestId('asistente-interrumpir'));

                expect(creados).toHaveLength(2);
                expect(screen.queryByTestId('asistente-interrumpir')).not.toBeInTheDocument();
                act(() => hablado[0].onend!());
                expect(creados).toHaveLength(2);
            });

            it('rn_105 el botón termina la conversación y no vuelve a escuchar', async () => {
                await montar();
                await waitFor(() => expect(screen.getByTestId('asistente-conversar')).toBeEnabled());
                await userEvent.click(screen.getByTestId('asistente-conversar'));
                await userEvent.click(screen.getByTestId('asistente-conversar'));

                expect(ultimo().stop).toHaveBeenCalled();
                expect(screen.getByTestId('asistente-conversar')).toHaveAttribute('aria-pressed', 'false');
                expect(creados).toHaveLength(1);
            });

            it('rn_105 tras dos escuchas seguidas sin voz termina sola', async () => {
                const mensaje = vi.spyOn(planeacionService, 'mensaje');
                await montar();
                await waitFor(() => expect(screen.getByTestId('asistente-conversar')).toBeEnabled());
                await userEvent.click(screen.getByTestId('asistente-conversar'));
                act(() => ultimo().onend!());
                expect(creados).toHaveLength(2);
                act(() => ultimo().onend!());

                expect(screen.getByTestId('asistente-conversar')).toHaveAttribute('aria-pressed', 'false');
                expect(creados).toHaveLength(2);
                expect(mensaje).not.toHaveBeenCalled();
            });

            it('rn_105 sin permiso de micrófono termina y lo explica', async () => {
                await montar();
                await waitFor(() => expect(screen.getByTestId('asistente-conversar')).toBeEnabled());
                await userEvent.click(screen.getByTestId('asistente-conversar'));
                act(() => {
                    ultimo().onerror!({ error: 'not-allowed' });
                    ultimo().onend!();
                });

                expect(screen.getByTestId('asistente-voz-estado')).toHaveTextContent('permiso para usar el micrófono');
                expect(screen.getByTestId('asistente-conversar')).toHaveAttribute('aria-pressed', 'false');
            });

            it('rn_105 sin un plan abierto no se puede conversar', async () => {
                await montar(<p>inicio</p>);

                expect(screen.getByTestId('asistente-conversar')).toBeDisabled();
            });
        });

        it('rn_100 sin soporte del navegador el micrófono queda deshabilitado y explica por qué', async () => {
            delete window.webkitSpeechRecognition;
            await montar();

            expect(screen.getByTestId('asistente-microfono')).toBeDisabled();
            expect(screen.getByTestId('asistente-microfono')).toHaveAttribute('title', expect.stringContaining('Chrome o Edge'));
        });
    });
});
