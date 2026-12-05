import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardarTokenAcceso } from '../../../auth/tokenAcceso';
import { parquetUploadService } from './ParquetUploadService';

describe('parquetUploadService', () => {
    let fetchMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        guardarTokenAcceso('token-de-prueba');
        fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true, data: { filas: 2, columnas: ['canal'] }, message: 'ok' }));
        vi.stubGlobal('fetch', fetchMock);
    });

    it('sube el archivo como multipart sin fijar Content-Type', async () => {
        const archivo = new File(['canal\nDROGUERÍA'], 'base.csv', { type: 'text/csv' });

        await parquetUploadService.uploadFlatFile(archivo);

        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
        expect(url).toBe('/api/ParquetUpload/cargar-base');
        const headers = new Headers(init.headers);
        expect(headers.get('Authorization')).toBe('Bearer token-de-prueba');
        expect(headers.has('Content-Type')).toBe(false);
        expect((init.body as FormData).get('archivo')).toBe(archivo);
    });

    it('consulta las filas crudas', async () => {
        await parquetUploadService.getRawData();

        expect(fetchMock.mock.calls[0][0]).toBe('/api/ParquetUpload/datos-crudos');
    });
});
