import { describe, expect, it, vi } from 'vitest';
import { healthCheckService } from './HealthCheckService';

describe('healthCheckService', () => {
    it.each([
        ['ping', '/api/HealthCheck/ping'],
        ['pingAuth', '/api/HealthCheck/pingauth'],
    ] as const)('%s consulta %s', async (metodo, url) => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ success: true, data: { mode: 'BACK_MOCK' }, message: 'ok' }));
        vi.stubGlobal('fetch', fetchMock);

        await expect(healthCheckService[metodo]()).resolves.toEqual({ mode: 'BACK_MOCK' });
        expect(fetchMock.mock.calls[0][0]).toBe(url);
    });
});
