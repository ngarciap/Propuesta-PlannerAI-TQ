import { afterEach, describe, expect, it, vi } from 'vitest';

const cargar = async () => {
    vi.resetModules();
    return import('./oidc');
};

describe('configuración OIDC', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('en desarrollo usa el IdentityServer de DESA si no se configura', async () => {
        expect((await cargar()).oidcFaltante()).toEqual([]);
    });

    it('fuera de desarrollo no inventa valores: dice cuáles faltan', async () => {
        vi.stubEnv('DEV', false);
        vi.stubEnv('VITE_OIDC_AUTHORITY', '#{VITE_OIDC_AUTHORITY}#');

        expect((await cargar()).oidcFaltante()).toEqual(['VITE_OIDC_AUTHORITY', 'VITE_OIDC_CLIENT_ID']);
    });
});
