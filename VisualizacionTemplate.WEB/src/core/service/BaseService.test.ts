import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarTokenAcceso } from '../../auth/tokenAcceso';
import { BaseRepository } from '../repository/BaseRepository';
import { BaseService } from './BaseService';

interface Registro {
    id?: number | string;
    nombre: string;
    lineaId?: string | null;
}

class RegistroService extends BaseService<Registro> {
    constructor() {
        super(new BaseRepository<Registro>('Registro'));
    }
}

const ok = (data: unknown) => Response.json({ success: true, data, message: 'ok' });

describe('BaseRepository y BaseService', () => {
    let fetchMock: ReturnType<typeof vi.fn>;
    const llamada = (n = 0) => {
        const [url, init] = fetchMock.mock.calls[n] as [string, RequestInit];
        return { url, metodo: init.method ?? 'GET', headers: new Headers(init.headers), cuerpo: init.body && JSON.parse(init.body as string) };
    };

    beforeEach(() => {
        guardarTokenAcceso('token-de-prueba');
        fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
    });

    it('consulta la lista con filtros y el token del usuario', async () => {
        fetchMock.mockResolvedValue(ok([{ id: 1, nombre: 'Línea A' }]));

        const registros = await new RegistroService().fetchAll({ activo: 'true' });

        expect(registros).toEqual([{ id: 1, nombre: 'Línea A' }]);
        expect(llamada().url).toBe('/api/Registro/obtenerregistros?activo=true');
        expect(llamada().headers.get('Authorization')).toBe('Bearer token-de-prueba');
    });

    it('consulta un registro por id', async () => {
        fetchMock.mockResolvedValue(ok({ id: 7, nombre: 'Línea B' }));

        await expect(new RegistroService().fetchById('7')).resolves.toEqual({ id: 7, nombre: 'Línea B' });
        expect(llamada().url).toBe('/api/Registro/obtenerregistro/7');
    });

    it('crea cuando el registro no tiene id y convierte en null los ids vacíos', async () => {
        fetchMock.mockResolvedValue(ok({ id: 9 }));

        await new RegistroService().save({ nombre: 'Nueva', lineaId: '' });

        expect(llamada()).toMatchObject({ url: '/api/Registro/crearregistro', metodo: 'POST', cuerpo: { nombre: 'Nueva', lineaId: null } });
    });

    it('actualiza cuando el registro tiene id', async () => {
        fetchMock.mockResolvedValue(ok(true));

        await expect(new RegistroService().save({ id: 3, nombre: 'Editada' })).resolves.toBe(true);

        expect(llamada()).toMatchObject({ url: '/api/Registro/actualizarregistro/3', metodo: 'PUT', cuerpo: { id: 3, nombre: 'Editada' } });
    });

    it('elimina por id', async () => {
        fetchMock.mockResolvedValue(ok(true));

        await expect(new RegistroService().remove('3')).resolves.toBe(true);

        expect(llamada()).toMatchObject({ url: '/api/Registro/eliminarregistro/3', metodo: 'DELETE' });
    });

    it('no envía Authorization cuando no hay sesión', async () => {
        guardarTokenAcceso(null);
        fetchMock.mockResolvedValue(ok([]));

        await new RegistroService().fetchAll();

        expect(llamada().headers.has('Authorization')).toBe(false);
    });
});
