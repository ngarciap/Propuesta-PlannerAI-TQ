import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardarTokenAcceso } from '../../auth/tokenAcceso';
import { requestArchivo, requestBoolean, requestJson } from './api.helper';

const responderJson = (cuerpo: unknown, status = 200) =>
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(cuerpo, { status })));

describe('requestJson', () => {
    it('devuelve data cuando ApiResponse es exitosa', async () => {
        responderJson({ success: true, data: { id: 1 }, message: 'ok' });

        await expect(requestJson('/api/Entidad/obtenerregistro/1')).resolves.toEqual({ id: 1 });
    });

    it('lanza el message cuando ApiResponse no es exitosa', async () => {
        responderJson({ success: false, data: null, message: 'Registro no encontrado' }, 404);

        await expect(requestJson('/api/Entidad/obtenerregistro/9')).rejects.toThrow(new Error('Registro no encontrado'));
    });

    it('reporta error de red cuando fetch falla', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

        await expect(requestJson('/api/Entidad/obtenerregistros')).rejects.toThrow('Error de red o CORS al conectar con el backend');
    });

    it('reporta backend no disponible cuando responde HTML', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
            new Response('<!doctype html><html></html>', { headers: { 'content-type': 'text/html' } }),
        ));

        await expect(requestJson('/api/Entidad/obtenerregistros')).rejects.toThrow('El backend no está disponible');
    });
});

describe('requestBoolean', () => {
    it('devuelve el data booleano de ApiResponse', async () => {
        responderJson({ success: true, data: true, message: 'Registro eliminado exitosamente' });

        await expect(requestBoolean('/api/Entidad/eliminarregistro/1', { method: 'DELETE' })).resolves.toBe(true);
    });

    it('lanza el message cuando el backend rechaza la operación', async () => {
        responderJson({ success: false, data: null, message: 'body -> nombre: Field required' }, 400);

        await expect(requestBoolean('/api/Entidad/actualizarregistro/1', { method: 'PUT' }))
            .rejects.toThrow(new Error('body -> nombre: Field required'));
    });
});

describe('token de acceso', () => {
    const autorizacion = () => new Headers((vi.mocked(fetch).mock.calls[0][1] as RequestInit).headers).get('Authorization');

    afterEach(() => guardarTokenAcceso(null));

    it('requestJson lo envía cuando hay sesión', async () => {
        guardarTokenAcceso('token-de-ana');
        responderJson({ success: true, data: 1, message: 'ok' });

        await requestJson('/api/Tablero/tablero', { method: 'POST' });

        expect(autorizacion()).toBe('Bearer token-de-ana');
    });

    it('sin sesión no envía Authorization', async () => {
        responderJson({ success: true, data: 1, message: 'ok' });

        await requestJson('/api/Tablero/tablero');

        expect(autorizacion()).toBeNull();
    });

    it('respeta un Authorization explícito', async () => {
        guardarTokenAcceso('token-de-ana');
        responderJson({ success: true, data: 1, message: 'ok' });

        await requestJson('/api/Externo/consulta', { headers: { Authorization: 'Bearer otro' } });

        expect(autorizacion()).toBe('Bearer otro');
    });
});

describe('requestArchivo', () => {
    it('devuelve el archivo tal cual llega', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('pais;valor\n', { headers: { 'content-type': 'text/csv' } })));

        const archivo = await requestArchivo('/api/Cargue/plantilla');

        expect(await archivo.text()).toBe('pais;valor\n');
    });

    it('no entrega la página HTML del frontend como si fuera el archivo', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<!doctype html><html></html>', { headers: { 'content-type': 'text/html' } })));

        await expect(requestArchivo('/api/Cargue/plantilla')).rejects.toThrow('El backend no está disponible o la URL configurada no es correcta.');
    });

    it('lanza el message del ApiResponse cuando el backend rechaza la descarga', async () => {
        responderJson({ success: false, data: null, message: 'No tiene permisos' }, 403);

        await expect(requestArchivo('/api/Cargue/plantilla')).rejects.toThrow(new Error('No tiene permisos'));
    });
});
