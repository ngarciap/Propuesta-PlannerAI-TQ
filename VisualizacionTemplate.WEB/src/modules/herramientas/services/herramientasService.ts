import { BaseRepository } from '../../../core/repository/BaseRepository';
import { requestJson } from '../../../shared/services/api.helper';
import type { Catalogo } from '../types/herramientas.types';

class HerramientasRepository extends BaseRepository<Catalogo> {
    constructor() {
        super('Herramientas');
    }

    obtenerCatalogo(): Promise<Catalogo> {
        return requestJson<Catalogo>(`${this.baseUrl}/catalogo`, { headers: this.getAuthHeaders() });
    }
}

export const herramientasService = new HerramientasRepository();
