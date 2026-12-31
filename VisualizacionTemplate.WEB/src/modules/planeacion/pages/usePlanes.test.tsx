import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { planeacionService } from '../services/PlaneacionService';
import type { Contexto, Operacion, PlanGuardado } from '../types/planeacion.types';
import { ConPlanesCargados, PlanesProvider } from './PlanesContext';
import { cambiosSinGuardar, claveDePlan, sinGuardar, useEstadoPlanes, usePlanes, errorPorMesCerrado } from './usePlanes';

const CONTEXTO: Contexto = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };
const CLAVE = claveDePlan(CONTEXTO);
const op = (valor: number): Operacion => ({ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'M1', valores: { 1: valor } });

describe('lo guardado frente a lo pendiente', () => {
    const a = op(1);
    const b = op(2);
    const guardado: PlanGuardado = { contexto: CONTEXTO, operaciones: [a], version: 1 };

    it('una operación igual a una guardada pero digitada de nuevo sigue pendiente', () => {
        expect(sinGuardar([a, op(1)], guardado)).toHaveLength(1);
    });

    it('cuenta las operaciones nuevas y las guardadas que se quitaron', () => {
        expect(cambiosSinGuardar({ [CLAVE]: { contexto: CONTEXTO, operaciones: [a, b] } }, { [CLAVE]: guardado })).toBe(1);
        expect(cambiosSinGuardar({ [CLAVE]: { contexto: CONTEXTO, operaciones: [b] } }, { [CLAVE]: guardado })).toBe(2);
        expect(cambiosSinGuardar({}, { [CLAVE]: guardado })).toBe(1);
    });
});

describe('cambios sin guardar de una operación con varios meses', () => {
    const trimestre: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'M1', valores: { 4: 3000, 5: 3000, 6: 3000 } };
    const marcas: Operacion = { tipo: 'redistribuir_marcas', periodo: 'ano', focos: [{ mercado: 'M1', marca: 'Marca A', cifra: 60000 }], total_linea: 150000, metodo: 'peso_historico' };
    const vacia: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: 'M1', valores: {} };
    const plan = (operaciones: Operacion[]) => ({ [CLAVE]: { contexto: CONTEXTO, operaciones } });

    it('cuenta un cambio por cada mes y uno por cada operación de otro tipo', () => {
        expect(cambiosSinGuardar(plan([trimestre]), {})).toBe(3);
        expect(cambiosSinGuardar(plan([trimestre, marcas, op(1)]), {})).toBe(5);
        expect(cambiosSinGuardar(plan([vacia]), {})).toBe(1);
    });

    it('cuenta por sus meses la operación guardada que se quita', () => {
        const guardado: PlanGuardado = { contexto: CONTEXTO, operaciones: [trimestre], version: 1 };

        expect(cambiosSinGuardar(plan([]), { [CLAVE]: guardado })).toBe(3);
        expect(cambiosSinGuardar(plan([trimestre]), { [CLAVE]: guardado })).toBe(0);
    });
});

describe('useEstadoPlanes', () => {
    beforeEach(() => vi.restoreAllMocks());

    it('guarda solo los planes con cambios y lo digitado mientras guardaba sigue pendiente', async () => {
        let responder: (p: PlanGuardado[]) => void = () => {};
        vi.spyOn(planeacionService, 'guardarPlanes').mockImplementation(() => new Promise((r) => { responder = r; }));
        const otro = { ...CONTEXTO, linea: 'Antigripales' };
        const guardadoOtro: PlanGuardado = { contexto: otro, operaciones: [op(5)], version: 3 };
        const { result } = renderHook(() => useEstadoPlanes());
        act(() => result.current.cargar([guardadoOtro]));
        const primera = op(1);
        act(() => result.current.setPlanes((p) => ({ ...p, [CLAVE]: { contexto: CONTEXTO, operaciones: [primera] } })));

        let guardando: Promise<void> = Promise.resolve();
        act(() => { guardando = result.current.guardar(); });
        act(() => result.current.setPlanes((p) => ({ ...p, [CLAVE]: { contexto: CONTEXTO, operaciones: [primera, op(2)] } })));
        await act(async () => { responder([{ contexto: CONTEXTO, operaciones: [primera], version: 1 }]); await guardando; });

        expect(planeacionService.guardarPlanes).toHaveBeenCalledWith([{ contexto: CONTEXTO, operaciones: [primera], version: 0 }]);
        expect(result.current.guardados[CLAVE].version).toBe(1);
        expect(result.current.cambios).toBe(1);
    });

    it('RN-94 descartar vuelve a lo guardado y olvida los planes que nunca se guardaron', () => {
        const otro = { ...CONTEXTO, linea: 'Antigripales' };
        const guardada = op(1);
        const { result } = renderHook(() => useEstadoPlanes());
        act(() => result.current.cargar([{ contexto: CONTEXTO, operaciones: [guardada], version: 1 }]));
        act(() => result.current.setPlanes({
            [CLAVE]: { contexto: CONTEXTO, operaciones: [guardada, op(2), op(3)] },
            [claveDePlan(otro)]: { contexto: otro, operaciones: [op(4)] },
        }));
        expect(result.current.cambios).toBe(3);

        act(() => result.current.descartar());

        expect(result.current.planes).toEqual({ [CLAVE]: { contexto: CONTEXTO, operaciones: [guardada] } });
        expect(result.current.cambios).toBe(0);
    });

    it('si el servidor rechaza el guardado los cambios siguen pendientes', async () => {
        vi.spyOn(planeacionService, 'guardarPlanes').mockRejectedValue(new Error('cambió'));
        const { result } = renderHook(() => useEstadoPlanes());
        act(() => result.current.setPlanes({ [CLAVE]: { contexto: CONTEXTO, operaciones: [op(1)] } }));

        await act(async () => { await expect(result.current.guardar()).rejects.toThrow('cambió'); });

        expect(result.current.cambios).toBe(1);
        expect(result.current.guardando).toBe(false);
    });
});

function Plan() {
    const { planes, cambios } = usePlanes();
    return <span data-testid="plan">{`${planes[CLAVE]?.operaciones.length ?? 0}|${cambios}`}</span>;
}

describe('PlanesProvider', () => {
    beforeEach(() => vi.restoreAllMocks());

    it('CA-09-12 abre la aplicación con los planes guardados y sin cambios pendientes', async () => {
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([{ contexto: CONTEXTO, operaciones: [op(1)], version: 2 }]);

        render(<PlanesProvider><Plan /></PlanesProvider>);

        expect(await screen.findByTestId('plan')).toHaveTextContent('1|0');
    });

    it('si no puede cargar lo guardado abre igual con el plan vacío', async () => {
        vi.spyOn(planeacionService, 'planes').mockRejectedValue(new Error('no disponible'));
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        render(<PlanesProvider><Plan /></PlanesProvider>);

        expect(await screen.findByTestId('plan')).toHaveTextContent('0|0');
        await waitFor(() => expect(console.warn).toHaveBeenCalled());
    });

    it('mientras carga lo guardado solo esperan las pantallas de planeación', async () => {
        let responder: (p: PlanGuardado[]) => void = () => {};
        vi.spyOn(planeacionService, 'planes').mockImplementation(() => new Promise((r) => { responder = r; }));

        render(<PlanesProvider><span data-testid="inicio" /><ConPlanesCargados><Plan /></ConPlanesCargados></PlanesProvider>);

        expect(screen.getByTestId('inicio')).toBeInTheDocument();
        expect(screen.getByTestId('planes-cargando')).toBeInTheDocument();
        await act(async () => responder([{ contexto: CONTEXTO, operaciones: [op(1)], version: 1 }]));
        expect(screen.getByTestId('plan')).toHaveTextContent('1|0');
    });

    it('lo guardado no pisa un plan que ya se digitó en la sesión', async () => {
        const { result } = renderHook(() => useEstadoPlanes());
        const digitada = op(9);
        act(() => result.current.setPlanes({ [CLAVE]: { contexto: CONTEXTO, operaciones: [digitada] } }));

        act(() => result.current.cargar([{ contexto: CONTEXTO, operaciones: [op(1)], version: 1 }]));

        expect(result.current.planes[CLAVE].operaciones).toEqual([digitada]);
    });
});

describe('errorPorMesCerrado', () => {
    const fijar = (valores: Record<number, number | null>): Operacion => ({ tipo: 'fijar_celdas', variable: 'mercado', entidad: 'M1', valores });

    it('rechaza una cifra en un mes con real, no el borrado ni un mes abierto', () => {
        const hastaSeptiembre = (mes: number) => mes <= 9;
        expect(errorPorMesCerrado([fijar({ 9: 5 })], 2026, hastaSeptiembre)).toBe('2026-09 está cerrado: tiene el real y no se edita.');
        expect(errorPorMesCerrado([fijar({ 9: null, 10: 5 })], 2026, hastaSeptiembre)).toBeNull();
    });
});
