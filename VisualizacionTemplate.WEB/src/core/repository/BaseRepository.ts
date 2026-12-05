import { urlApi } from '../env';
import { requestArchivo, requestJson, requestBoolean } from '../../shared/services/api.helper';

export type Id = string | number;

export class BaseRepository<T> {
    protected baseUrl: string;
    protected endpoint: string;

    constructor(endpoint: string) {
        this.endpoint = endpoint;
        this.baseUrl = urlApi(endpoint);
    }

    protected getAuthHeaders(): Record<string, string> {
        return { 'Content-Type': 'application/json' };
    }

    protected subir<R>(ruta: string, campos: Record<string, string | Blob>): Promise<R> {
        const form = new FormData();
        Object.entries(campos).forEach(([nombre, valor]) => form.append(nombre, valor));
        // Sin Content-Type: el navegador lo arma con el boundary del multipart.
        return requestJson<R>(`${this.baseUrl}/${ruta}`, { method: 'POST', body: form });
    }

    protected descargar(ruta: string): Promise<Blob> {
        return requestArchivo(`${this.baseUrl}/${ruta}`);
    }

    async getAll(params?: Record<string, string>): Promise<T[]> {
        const query = params ? new URLSearchParams(params).toString() : '';
        return requestJson<T[]>(`${this.baseUrl}/obtenerregistros${query ? `?${query}` : ''}`, {
            headers: this.getAuthHeaders()
        });
    }

    async getById(id: Id): Promise<T> {
        return requestJson<T>(`${this.baseUrl}/obtenerregistro/${id}`, {
            headers: this.getAuthHeaders()
        });
    }

    async create(data: Partial<T>): Promise<string> {
        return requestJson<string>(`${this.baseUrl}/crearregistro`, {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify(data)
        });
    }

    async update(id: Id, data: Partial<T>): Promise<boolean> {
        return requestBoolean(`${this.baseUrl}/actualizarregistro/${id}`, {
            method: 'PUT',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ ...data, id })
        });
    }

    async delete(id: Id): Promise<boolean> {
        return requestBoolean(`${this.baseUrl}/eliminarregistro/${id}`, {
            method: 'DELETE',
            headers: this.getAuthHeaders()
        });
    }
}
