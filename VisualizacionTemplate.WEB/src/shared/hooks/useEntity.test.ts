import { act, renderHook } from '@testing-library/react';
import toast from 'react-hot-toast';
import { describe, expect, it, vi } from 'vitest';
import { BaseRepository } from '../../core/repository/BaseRepository';
import { BaseService } from '../../core/service/BaseService';
import { useEntity } from './useEntity';

interface Registro {
    id: number;
    nombre: string;
}

class RegistroService extends BaseService<Registro> {
    constructor() {
        super(new BaseRepository<Registro>('Registro'));
    }
}

describe('useEntity', () => {
    it('carga los registros del servicio', async () => {
        const servicio = new RegistroService();
        vi.spyOn(servicio, 'fetchAll').mockResolvedValue([{ id: 1, nombre: 'Línea A' }]);
        const { result } = renderHook(() => useEntity(servicio));

        await act(() => result.current.loadAll());

        expect(result.current.data).toEqual([{ id: 1, nombre: 'Línea A' }]);
        expect(result.current.loading).toBe(false);
        expect(result.current.error).toBeNull();
    });

    it('expone el mensaje del backend cuando la carga falla', async () => {
        const servicio = new RegistroService();
        vi.spyOn(servicio, 'fetchAll').mockRejectedValue(new Error('Registro no encontrado'));
        const aviso = vi.spyOn(toast, 'error');
        const { result } = renderHook(() => useEntity(servicio));

        await act(() => result.current.loadAll());

        expect(result.current.error).toBe('Registro no encontrado');
        expect(aviso).toHaveBeenCalledWith('Registro no encontrado');
    });

    it('recarga la lista después de guardar', async () => {
        const servicio = new RegistroService();
        const guardar = vi.spyOn(servicio, 'save').mockResolvedValue('1');
        vi.spyOn(servicio, 'fetchAll').mockResolvedValue([{ id: 1, nombre: 'Nueva' }]);
        const { result } = renderHook(() => useEntity(servicio));

        let guardado = false;
        await act(async () => {
            guardado = await result.current.save({ nombre: 'Nueva' });
        });

        expect(guardado).toBe(true);
        expect(guardar).toHaveBeenCalledWith({ nombre: 'Nueva' });
        expect(result.current.data).toEqual([{ id: 1, nombre: 'Nueva' }]);
    });

    it('elimina y recarga la lista', async () => {
        const servicio = new RegistroService();
        const eliminar = vi.spyOn(servicio, 'remove').mockResolvedValue(true);
        vi.spyOn(servicio, 'fetchAll').mockResolvedValue([]);
        const { result } = renderHook(() => useEntity(servicio));

        let eliminado = false;
        await act(async () => {
            eliminado = await result.current.remove('1');
        });

        expect(eliminado).toBe(true);
        expect(eliminar).toHaveBeenCalledWith('1');
        expect(result.current.data).toEqual([]);
    });

    it('consulta un registro por id', async () => {
        const servicio = new RegistroService();
        vi.spyOn(servicio, 'fetchById').mockResolvedValue({ id: 2, nombre: 'Línea B' });
        const { result } = renderHook(() => useEntity(servicio));

        let registro: Registro | null = null;
        await act(async () => {
            registro = await result.current.fetchById('2');
        });

        expect(registro).toEqual({ id: 2, nombre: 'Línea B' });
    });

    it.each([
        ['save', (h: ReturnType<typeof useEntity<Registro>>) => h.save({ nombre: 'X' }), false],
        ['remove', (h: ReturnType<typeof useEntity<Registro>>) => h.remove('1'), false],
        ['fetchById', (h: ReturnType<typeof useEntity<Registro>>) => h.fetchById('1'), null],
    ] as const)('cuando %s falla expone el error y no lanza', async (metodo, accion, esperado) => {
        const servicio = new RegistroService();
        vi.spyOn(servicio, metodo).mockRejectedValue(new Error('Registro no encontrado'));
        const aviso = vi.spyOn(toast, 'error');
        const { result } = renderHook(() => useEntity(servicio));

        let resultado: unknown;
        await act(async () => {
            resultado = await accion(result.current);
        });

        expect(resultado).toBe(esperado);
        expect(result.current.error).toBe('Registro no encontrado');
        expect(aviso).toHaveBeenCalledWith('Registro no encontrado');
    });
});
