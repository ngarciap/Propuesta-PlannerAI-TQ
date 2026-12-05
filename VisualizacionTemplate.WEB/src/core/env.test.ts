import { describe, expect, it, vi } from 'vitest';
import { authDesactivada, leerEnv, urlApi } from './env';

describe('env', () => {
    it('trata un marcador del pipeline sin reemplazar como valor vacío', () => {
        vi.stubEnv('VITE_API_BASE_URL', '#{VITE_API_BASE_URL}#');

        expect(leerEnv('VITE_API_BASE_URL')).toBeUndefined();
        expect(urlApi('HealthCheck')).toBe('/api/HealthCheck');
    });

    it('arma la URL de la API sobre la base configurada', () => {
        vi.stubEnv('VITE_API_BASE_URL', 'https://api.tq.com.co/');

        expect(urlApi('HealthCheck')).toBe('https://api.tq.com.co/api/HealthCheck');
    });

    it.each([
        ['true', true],
        ['false', false],
        ['#{VITE_AUTH_DISABLED}#', false],
        ['', false],
    ])('VITE_AUTH_DISABLED=%s desactiva el login: %s', (valor, esperado) => {
        vi.stubEnv('VITE_AUTH_DISABLED', valor);

        expect(authDesactivada()).toBe(esperado);
    });
});
