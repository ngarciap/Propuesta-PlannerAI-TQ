import { BaseRepository } from '../../../core/repository/BaseRepository';
import { requestJson } from '../../../shared/services/api.helper';
import type { Corte } from '../types/configuracion.types';

class ConfiguracionRepository extends BaseRepository<Corte> {
    constructor() {
        super('Configuracion');
    }

    obtenerCorte(): Promise<Corte> {
        return requestJson<Corte>(`${this.baseUrl}/corte`, { headers: this.getAuthHeaders() });
    }

    guardarCorte(periodo: string | null, version: number): Promise<Corte> {
        return requestJson<Corte>(`${this.baseUrl}/corte`, {
            method: 'PUT',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ periodo, version }),
        });
    }
}

export const configuracionService = new ConfiguracionRepository();
