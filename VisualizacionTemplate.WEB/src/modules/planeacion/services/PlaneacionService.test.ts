import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Contexto, TurnoAnterior } from '../types/planeacion.types';
import { planeacionService } from './PlaneacionService';

const CONTEXTO: Contexto = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };

describe('planeacionService', () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        fetchMock = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ success: true, data: {}, message: 'ok' })));
        vi.stubGlobal('fetch', fetchMock);
    });

    const llamada = (i = 0) => {
        const [url, init] = fetchMock.mock.calls[i] as [string, RequestInit];
        return { url, metodo: init.method ?? 'GET', cuerpo: init.body ? JSON.parse(init.body as string) : undefined };
    };

    it('consulta los contextos', async () => {
        await planeacionService.contextos();

        expect(llamada()).toEqual({ url: '/api/Planeacion/contextos', metodo: 'GET', cuerpo: undefined });
    });

    it('envía el contexto y las operaciones a calcular, simular y tablero', async () => {
        const op = { tipo: 'registrar_evento' as const, mercado: 'M1', entidad: 'Marca A', mes: 2, nombre: 'Llenado', monto: 50 };

        await planeacionService.calcular(CONTEXTO, [op]);
        await planeacionService.simular(CONTEXTO, [], [op]);
        await planeacionService.tablero(CONTEXTO, [op], 'inventario', 'Marca A');

        expect(llamada(0)).toEqual({ url: '/api/Planeacion/calcular', metodo: 'POST', cuerpo: { contexto: CONTEXTO, operaciones: [op] } });
        expect(llamada(1).cuerpo).toEqual({ contexto: CONTEXTO, operaciones: [], propuesta: [op] });
        expect(llamada(2).cuerpo).toEqual({ contexto: CONTEXTO, operaciones: [op], vista: 'inventario', entidad: 'Marca A' });
    });

    it('envía el mensaje al asistente', async () => {
        await planeacionService.mensaje(CONTEXTO, [], 'hola');

        expect(llamada()).toEqual({ url: '/api/Asistente/mensaje', metodo: 'POST', cuerpo: { contexto: CONTEXTO, operaciones: [], mensaje: 'hola' } });
    });

    it('envía al asistente el mercado y el escenario de la pantalla solo cuando los hay', async () => {
        await planeacionService.mensaje(CONTEXTO, [], 'pon 5 en marzo', { mercado: 'Dolor y fiebre', escenario: 'PPTO' });
        await planeacionService.mensaje(CONTEXTO, [], 'pon 5 en marzo', { mercado: null, escenario: '2DA. REV.' });

        expect(llamada(0).cuerpo).toEqual({ contexto: CONTEXTO, operaciones: [], mensaje: 'pon 5 en marzo', mercado: 'Dolor y fiebre', escenario: 'PPTO' });
        expect(llamada(1).cuerpo).toEqual({ contexto: CONTEXTO, operaciones: [], mensaje: 'pon 5 en marzo', escenario: '2DA. REV.' });
    });

    it('RN-137 envía los turnos anteriores', async () => {
        const TURNOS: TurnoAnterior[] = [{ mensaje: 'copia el forecast', acciones: [{ agente: 'planificador', herramienta: 'copiar_forecast', parametros: {} }] }];
        await planeacionService.mensaje(CONTEXTO, [], 'todas', { mercado: null, escenario: null, historial: TURNOS });

        expect(llamada().cuerpo).toEqual({ contexto: CONTEXTO, operaciones: [], mensaje: 'todas', historial: TURNOS });
    });

    it('una contradicción del motor llega como error con su mensaje', async () => {
        fetchMock.mockResolvedValue(Response.json({ success: false, data: null, message: 'Las marcas foco superan el total línea.' }, { status: 422 }));

        await expect(planeacionService.calcular(CONTEXTO, [])).rejects.toThrow('superan el total línea');
    });

    it('carga y guarda los planes', async () => {
        const plan = { contexto: CONTEXTO, operaciones: [], version: 1 };

        await planeacionService.planes();
        await planeacionService.guardarPlanes([plan]);

        expect(llamada(0)).toEqual({ url: '/api/Planeacion/planes', metodo: 'GET', cuerpo: undefined });
        expect(llamada(1)).toEqual({ url: '/api/Planeacion/planes', metodo: 'PUT', cuerpo: { planes: [plan] } });
    });
});
