import { BaseRepository } from '../../../core/repository/BaseRepository';
import type { HealthCheck } from '../types/healthcheck.types';
import { requestJson } from '../../../shared/services/api.helper';

class HealthCheckRepository extends BaseRepository<HealthCheck> {
  constructor() {
    // Igual al prefix del APIRouter del backend.
    super('HealthCheck');
  }

  async ping(): Promise<HealthCheck> {
    const url = `${this.baseUrl}/ping`;
    return requestJson<HealthCheck>(url, {
      method: 'GET',
      headers: this.getAuthHeaders()
    });
  }

  async pingAuth(): Promise<HealthCheck> {
    const url = `${this.baseUrl}/pingauth`;
    return requestJson<HealthCheck>(url, {
      method: 'GET',
      headers: this.getAuthHeaders()
    });
  }
}

export const healthCheckService = new HealthCheckRepository();
