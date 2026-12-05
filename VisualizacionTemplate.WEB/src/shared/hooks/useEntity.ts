import { useState, useCallback } from 'react';
import toast from 'react-hot-toast';
import type { Id } from '../../core/repository/BaseRepository';
import { BaseService } from '../../core/service/BaseService';

const mensajeDe = (error: unknown, porDefecto: string) =>
    error instanceof Error && error.message ? error.message : porDefecto;

export const useEntity = <T>(service: BaseService<T>) => {
    const [data, setData] = useState<T[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const fallar = useCallback((err: unknown, porDefecto: string) => {
        const message = mensajeDe(err, porDefecto);
        setError(message);
        toast.error(message);
    }, []);

    const loadAll = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await service.fetchAll());
        } catch (err) {
            fallar(err, 'Error al cargar los registros');
        } finally {
            setLoading(false);
        }
    }, [service, fallar]);

    const save = async (record: Partial<T>) => {
        setLoading(true);
        setError(null);
        try {
            await service.save(record);
            toast.success('Registro guardado exitosamente');
            await loadAll();
            return true;
        } catch (err) {
            fallar(err, 'Error al guardar el registro');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const remove = async (id: Id) => {
        setLoading(true);
        setError(null);
        try {
            await service.remove(id);
            toast.success('Registro eliminado exitosamente');
            await loadAll();
            return true;
        } catch (err) {
            fallar(err, 'Error al eliminar el registro');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const fetchById = useCallback(async (id: Id) => {
        setLoading(true);
        setError(null);
        try {
            return await service.fetchById(id);
        } catch (err) {
            fallar(err, 'Error al consultar el registro');
            return null;
        } finally {
            setLoading(false);
        }
    }, [service, fallar]);

    return { data, loading, error, loadAll, save, remove, fetchById };
};
