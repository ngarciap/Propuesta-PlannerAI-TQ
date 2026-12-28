import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { ColumnaSoMovil, SoMovil, SolicitudSoMovil } from '../types/planeacion.types';
import SoMovilPage from './SoMovilPage';

const cifra = (clave: string, valor: number, extra: Partial<ColumnaSoMovil> = {}): ColumnaSoMovil => ({
    clave, tipo: 'cifra', titulo: clave.toUpperCase(), subtitulo: '', valores: Array(12).fill(valor),
    comparar_con: null, base: null, referencia: null, editable: false, historica: false, ...extra,
});

function informe(solicitud: SolicitudSoMovil): SoMovil {
    const editable = solicitud.mercado !== null;
    return {
        ano: 2026, mes_corte: 10, escenario: solicitud.escenario, revision_visible: 4, linea_del_mercado: editable ? 'Analgésicos' : null,
        mercados: ['Dolor y fiebre', 'Antigripales'], marcas: editable ? ['Marca A', 'Marca B'] : [], editable,
        columnas: [
            cifra('real_1', 100, { historica: true }),
            cifra('nueva_0', 110, { comparar_con: 'real_1', editable }),
            cifra('nueva_1', 200, { comparar_con: 'nueva_0', editable }),
        ],
        evacuacion: [
            cifra('real_1', 10, { historica: true }),
            cifra('nueva_0', 11, { comparar_con: 'real_1', editable: solicitud.marca !== null }),
            cifra('nueva_1', 25, { comparar_con: 'nueva_0', editable: solicitud.marca !== null }),
        ],
    };
}

const ultimaSolicitud = () => vi.mocked(planeacionService.soMovil).mock.lastCall![0];

async function filtrarMercado() {
    render(<SoMovilPage />);
    await userEvent.selectOptions(await screen.findByTestId('somovil-marca'), '');
    await waitFor(() => expect(ultimaSolicitud()).toMatchObject({ mercado: 'Dolor y fiebre', marca: null }));
}

async function digitarEnero(texto: string) {
    await userEvent.click(await screen.findByTestId('somovil-nueva_1-m1'));
    const input = screen.getByTestId('somovil-nueva_1-m1-input');
    await userEvent.clear(input);
    if (texto) await userEvent.type(input, texto);
    await userEvent.keyboard('{Enter}');
}

describe('SoMovilPage', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue({
            paises: ['Colombia'], lineas: ['Analgésicos'], tipos_venta: ['Comercial', 'Institucional'], anos: [2026, 2027],
            inicial: { pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'Dolor y fiebre', marca: 'Marca A' },
        });
        vi.spyOn(planeacionService, 'soMovil').mockImplementation((s) => Promise.resolve(informe(s)));
    });

    it('CA-09-22 abre con escenario PPTO y el primer mercado y marca de la primera línea', async () => {
        render(<SoMovilPage />);

        expect(await screen.findByTestId('planeacion-somovil-informe')).toBeInTheDocument();
        expect(planeacionService.soMovil).toHaveBeenCalledWith({
            escenario: 'PPTO', pais: 'Colombia', tipo_venta: 'Comercial', linea: 'Analgésicos', mercado: 'Dolor y fiebre', marca: 'Marca A', planes: [],
        });
        expect(screen.getByTestId('somovil-real_1-ano')).toHaveTextContent('1.200');
        expect(screen.getByTestId('somovil-nueva_0-var_ano')).toHaveTextContent('10% ∆');
        expect(screen.getByTestId('planeacion-somovil-ritmos')).toBeInTheDocument();
    });

    it('CA-09-01 en un nivel agregado la Nueva Proyección no se edita', async () => {
        render(<SoMovilPage />);
        await userEvent.selectOptions(await screen.findByTestId('somovil-mercado'), '');

        await waitFor(() => expect(ultimaSolicitud()).toMatchObject({ mercado: null, marca: null }));
        expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('Filtre un mercado para planear.');
        await userEvent.click(screen.getByTestId('somovil-nueva_1-m1'));
        expect(screen.queryByTestId('somovil-nueva_1-m1-input')).not.toBeInTheDocument();
    });

    it('CA-09-03 digitar un mes del año siguiente lo fija en el plan de mercado de PAN-01', async () => {
        await filtrarMercado();
        await digitarEnero('999');

        await waitFor(() => expect(ultimaSolicitud().planes).toEqual([{
            contexto: { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 },
            operaciones: [{ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 999 } }],
        }]));
        expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('1 mes(es) fijado(s)');
    });

    async function digitarEstimado(celda: string, texto: string) {
        await userEvent.click(await screen.findByTestId(celda));
        await userEvent.clear(screen.getByTestId(`${celda}-input`));
        await userEvent.type(screen.getByTestId(`${celda}-input`), `${texto}{Enter}`);
    }

    it('CA-09-24 digitar un mes estimado lo fija en el plan del año en curso y solo ese año queda en amarillo', async () => {
        await filtrarMercado();
        await digitarEstimado('somovil-nueva_0-m11', '555');

        await waitFor(() => expect(ultimaSolicitud().planes).toEqual([{
            contexto: { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2026 },
            operaciones: [{ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 11: 555 } }],
        }]));
        await waitFor(() => expect(screen.getByTestId('somovil-nueva_0-m11')).toHaveClass('bg-pending-soft'));
        expect(screen.getByTestId('somovil-nueva_1-m11')).not.toHaveClass('bg-pending-soft');
        expect(screen.getByTestId('somovil-guardar')).toHaveTextContent('Guardar (1)');
        expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('1 mes(es) fijado(s)');
    });

    it('CA-09-24 los meses con real y los totales del año en curso no se editan', async () => {
        await filtrarMercado();
        for (const fila of ['m1', 'm10', 't4', 'ano']) expect(screen.getByTestId(`somovil-nueva_0-${fila}`)).not.toHaveAttribute('tabindex');
        expect(screen.getByTestId('somovil-nueva_0-m12')).toHaveAttribute('tabindex', '0');
    });

    it('CA-09-28 si el corte avanzó con la pantalla abierta, la cifra se rechaza y el mes queda con el real', async () => {
        await filtrarMercado();
        vi.mocked(planeacionService.soMovil).mockImplementation((s) => Promise.resolve({ ...informe(s), mes_corte: 11 }));
        await digitarEstimado('somovil-nueva_0-m11', '555');

        expect(await screen.findByTestId('somovil-error')).toHaveTextContent('2026-11 está cerrado');
        expect(screen.getByTestId('somovil-guardar')).toBeDisabled();
        expect(screen.getByTestId('somovil-nueva_0-m11')).not.toHaveAttribute('tabindex');
    });

    it('CA-09-05 una cifra negativa no se guarda', async () => {
        await filtrarMercado();
        const llamadas = vi.mocked(planeacionService.soMovil).mock.calls.length;
        await digitarEnero('-5');

        expect(screen.getByTestId('somovil-nueva_1-m1-input')).toHaveAttribute('aria-invalid', 'true');
        expect(planeacionService.soMovil).toHaveBeenCalledTimes(llamadas);
    });

    it('CA-09-06 borrar la cifra libera el mes y vuelve al forecast', async () => {
        await filtrarMercado();
        await digitarEnero('999');
        await waitFor(() => expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('1 mes(es)'));
        await digitarEnero('');

        await waitFor(() => expect(ultimaSolicitud().planes[0].operaciones.at(-1))
            .toEqual({ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: null } }));
        expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('0 mes(es) fijado(s)');
    });

    it('CA-09-04 cambiar el escenario vuelve a consultar el informe', async () => {
        render(<SoMovilPage />);
        await userEvent.selectOptions(await screen.findByTestId('somovil-escenario'), '2DA. REV.');

        await waitFor(() => expect(ultimaSolicitud().escenario).toBe('2DA. REV.'));
    });

    it('si el motor rechaza la cifra muestra el motivo y no la guarda', async () => {
        await filtrarMercado();
        vi.mocked(planeacionService.soMovil).mockRejectedValueOnce(new Error('Diciembre está cerrado.'));
        await digitarEnero('999');

        expect(await screen.findByTestId('somovil-error')).toHaveTextContent('Diciembre está cerrado.');
        expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('0 mes(es) fijado(s)');
    });

    describe('Evacuación y participación', () => {
        const PARTICIPACION = 'somovil-participacion-nueva_1';
        const EVACUACION = 'somovil-evacuacion-nueva_1';

        async function filtrarMarca() {
            await filtrarMercado();
            await userEvent.selectOptions(await screen.findByTestId('somovil-marca'), 'Marca A');
            await waitFor(() => expect(ultimaSolicitud().marca).toBe('Marca A'));
        }

        async function digitar(celda: string, texto: string) {
            await userEvent.click(await screen.findByTestId(celda));
            await userEvent.clear(screen.getByTestId(`${celda}-input`));
            await userEvent.type(screen.getByTestId(`${celda}-input`), `${texto}{Enter}`);
        }

        const operaciones = () => ultimaSolicitud().planes[0]?.operaciones ?? [];

        it('CA-09-17 sin marca muestra el total TQ en las tres tablas y solo se digita el mercado', async () => {
            await filtrarMercado();

            expect(screen.getByTestId(`${EVACUACION}-t1`)).toHaveTextContent('75');
            expect(screen.getByTestId(`${PARTICIPACION}-t1`)).toHaveTextContent(/^12,5$/);
            await userEvent.click(screen.getByTestId(`${PARTICIPACION}-m1`));
            await userEvent.click(screen.getByTestId(`${EVACUACION}-m1`));
            expect(screen.queryByTestId(`${PARTICIPACION}-m1-input`)).not.toBeInTheDocument();
            expect(screen.queryByTestId(`${EVACUACION}-m1-input`)).not.toBeInTheDocument();
        });

        it('CA-09-18 la participación se digita en % y queda en amarillo', async () => {
            await filtrarMarca();
            await digitar(`${PARTICIPACION}-m1`, '15,5');

            await waitFor(() => expect(operaciones()).toEqual([
                { tipo: 'fijar_celdas', variable: 'participacion', entidad: 'Marca A', valores: { 1: 0.155 } },
            ]));
            await waitFor(() => expect(screen.getByTestId(`${PARTICIPACION}-m1`)).toHaveClass('bg-pending-soft'));
            expect(screen.getByTestId('somovil-nueva_1-m1')).not.toHaveClass('bg-pending-soft');
            expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('1 en Marca A');
        });

        it('CA-09-19 digitar la evacuación de un mes reemplaza la participación digitada antes', async () => {
            await filtrarMarca();
            await digitar(`${PARTICIPACION}-m1`, '15');
            await waitFor(() => expect(operaciones()).toHaveLength(1));
            await digitar(`${EVACUACION}-m1`, '40');

            await waitFor(() => expect(operaciones().at(-1)).toMatchObject({ variable: 'evacuacion', valores: { 1: 40 } }));
            await waitFor(() => expect(screen.getByTestId(`${EVACUACION}-m1`)).toHaveClass('bg-pending-soft'));
            expect(screen.getByTestId(`${PARTICIPACION}-m1`)).not.toHaveClass('bg-pending-soft');
            expect(screen.getByTestId('somovil-estado-edicion')).toHaveTextContent('1 en Marca A');
        });

        it('CA-09-21 cambiar de mercado vuelve la marca a «(Todas)»', async () => {
            await filtrarMarca();
            await userEvent.selectOptions(screen.getByTestId('somovil-mercado'), 'Antigripales');

            await waitFor(() => expect(ultimaSolicitud()).toMatchObject({ mercado: 'Antigripales', marca: null }));
        });

        it('borrar una cifra que no está fijada no deja cambios pendientes', async () => {
            await filtrarMarca();
            const llamadas = vi.mocked(planeacionService.soMovil).mock.calls.length;
            await userEvent.click(screen.getByTestId(`${EVACUACION}-m1`));
            await userEvent.clear(screen.getByTestId(`${EVACUACION}-m1-input`));
            await userEvent.keyboard('{Enter}');

            expect(planeacionService.soMovil).toHaveBeenCalledTimes(llamadas);
            expect(screen.getByTestId('somovil-guardar')).toBeDisabled();
        });

        it('salir de una celda sin cambiar el texto no fija la cifra redondeada', async () => {
            vi.mocked(planeacionService.soMovil).mockImplementation((s) => {
                const i = informe(s);
                i.evacuacion[2].valores = Array(12).fill(25.0687);
                return Promise.resolve(i);
            });
            await filtrarMarca();
            const llamadas = vi.mocked(planeacionService.soMovil).mock.calls.length;
            await userEvent.click(screen.getByTestId(`${PARTICIPACION}-m1`));
            expect(screen.getByTestId(`${PARTICIPACION}-m1-input`)).toHaveValue('12,5');
            await userEvent.keyboard('{Enter}');

            expect(planeacionService.soMovil).toHaveBeenCalledTimes(llamadas);
            expect(screen.getByTestId('somovil-guardar')).toBeDisabled();
        });
    });

    describe('Guardar y Deshacer', () => {
        const CONTEXTO = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };
        const enero = () => screen.getByTestId('somovil-nueva_1-m1');

        beforeEach(() => {
            vi.spyOn(planeacionService, 'guardarPlanes').mockImplementation((planes) =>
                Promise.resolve(planes.map((p) => ({ ...p, version: p.version + 1 }))));
        });

        async function digitarMes(mes: number, texto: string) {
            await userEvent.click(await screen.findByTestId(`somovil-nueva_1-m${mes}`));
            const input = screen.getByTestId(`somovil-nueva_1-m${mes}-input`);
            await userEvent.clear(input);
            await userEvent.type(input, `${texto}{Enter}`);
            await waitFor(() => expect(ultimaSolicitud().planes[0]?.operaciones.at(-1)).toMatchObject({ valores: { [mes]: Number(texto) } }));
        }

        it('CA-09-11 la cifra digitada queda en amarillo hasta guardar', async () => {
            await filtrarMercado();
            expect(screen.getByTestId('somovil-guardar')).toBeDisabled();

            await digitarMes(1, '999');

            await waitFor(() => expect(enero()).toHaveClass('bg-pending-soft'));
            expect(enero()).toHaveAttribute('title', expect.stringContaining('sin guardar'));
            expect(screen.getByTestId('somovil-guardar')).toHaveTextContent('Guardar (1)');
        });

        it('CA-09-12 guardar envía el plan con su versión y quita el amarillo', async () => {
            await filtrarMercado();
            await digitarMes(1, '999');

            await userEvent.click(await screen.findByTestId('somovil-guardar'));

            expect(planeacionService.guardarPlanes).toHaveBeenCalledWith([{
                contexto: CONTEXTO, version: 0,
                operaciones: [{ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 999 } }],
            }]);
            await waitFor(() => expect(enero()).not.toHaveClass('bg-pending-soft'));
            expect(screen.getByTestId('somovil-guardar')).toBeDisabled();
        });

        it('CA-09-13 deshacer descarta de una vez las cifras sin guardar y deja lo guardado', async () => {
            await filtrarMercado();
            await digitarMes(1, '999');
            await userEvent.click(screen.getByTestId('somovil-guardar'));
            await waitFor(() => expect(screen.getByTestId('somovil-deshacer')).toBeDisabled());
            await digitarMes(2, '500');
            await digitarMes(3, '600');

            await userEvent.click(screen.getByTestId('somovil-deshacer'));

            await waitFor(() => expect(ultimaSolicitud().planes[0].operaciones).toEqual([
                { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'Dolor y fiebre', valores: { 1: 999 } },
            ]));
            expect(screen.getByTestId('somovil-deshacer')).toBeDisabled();
            expect(screen.getByTestId('somovil-nueva_1-m2')).not.toHaveClass('bg-pending-soft');
            expect(screen.getByTestId('somovil-nueva_1-m3')).not.toHaveClass('bg-pending-soft');
            expect(screen.getByTestId('somovil-mercado')).toHaveValue('Dolor y fiebre');
        });

        it('CA-09-15 cambiar el mercado con cifras sin guardar avisa y solo cambia si el Planner las descarta', async () => {
            await filtrarMercado();
            await digitarMes(1, '999');

            await userEvent.selectOptions(screen.getByTestId('somovil-mercado'), 'Antigripales');
            expect(screen.getByTestId('sin-guardar')).toHaveTextContent('Si no guarda, lo que hizo en esta pantalla se perderá.');
            await userEvent.click(screen.getByTestId('sin-guardar-cancel-button'));
            expect(screen.getByTestId('somovil-mercado')).toHaveValue('Dolor y fiebre');
            expect(enero()).toHaveClass('bg-pending-soft');

            await userEvent.selectOptions(screen.getByTestId('somovil-mercado'), 'Antigripales');
            await userEvent.click(screen.getByTestId('sin-guardar-confirm-button'));

            await waitFor(() => expect(ultimaSolicitud()).toMatchObject({ mercado: 'Antigripales', planes: [] }));
            expect(screen.getByTestId('somovil-guardar')).toBeDisabled();
        });

        it('CA-09-14 si otro Planner guardó antes, muestra el motivo y lo digitado sigue sin guardar', async () => {
            vi.mocked(planeacionService.guardarPlanes).mockRejectedValue(new Error('El plan cambió desde que lo abrió: recargue la página.'));
            await filtrarMercado();
            await digitarMes(1, '999');

            await userEvent.click(screen.getByTestId('somovil-guardar'));

            expect(await screen.findByTestId('somovil-error')).toHaveTextContent('recargue la página');
            expect(enero()).toHaveClass('bg-pending-soft');
            expect(screen.getByTestId('somovil-guardar')).toHaveTextContent('Guardar (1)');
        });
    });

    it('al abrir el panel del asistente la tabla se desplaza al extremo derecho', async () => {
        vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
        const Layout = () => {
            const [abierto, setAbierto] = useState(false);
            return <><button data-testid="abrir" onClick={() => setAbierto(true)} /><Outlet context={{ asistenteAbierto: abierto }} /></>;
        };
        const router = createMemoryRouter([{ element: <Layout />, children: [{ path: '/', element: <SoMovilPage /> }] }]);
        render(<RouterProvider router={router} />);
        const tabla = await screen.findByTestId('planeacion-somovil-informe');
        Object.defineProperty(tabla, 'scrollWidth', { configurable: true, value: 1864 });
        expect(tabla.scrollLeft).toBe(0);

        await userEvent.click(screen.getByTestId('abrir'));

        await waitFor(() => expect(tabla.scrollLeft).toBe(1864));
        vi.unstubAllGlobals();
    });
});
