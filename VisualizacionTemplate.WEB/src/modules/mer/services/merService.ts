import { BaseRepository } from '../../../core/repository/BaseRepository';
import { requestJson } from '../../../shared/services/api.helper';
import type { Esquema } from '../types/mer.types';

class MerRepository extends BaseRepository<Esquema> {
    constructor() {
        super('Mer');
    }

    obtenerEsquema(): Promise<Esquema> {
        return requestJson<Esquema>(`${this.baseUrl}/esquema`, { headers: this.getAuthHeaders() });
    }
}

export const merService = new MerRepository();
