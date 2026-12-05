const MARCADOR_PIPELINE = /^#\{.*\}#$/;

export function leerEnv(nombre: `VITE_${string}`): string | undefined {
    const valor: unknown = import.meta.env[nombre];
    return typeof valor === 'string' && valor.trim() !== '' && !MARCADOR_PIPELINE.test(valor) ? valor : undefined;
}

export const nombreApp = leerEnv('VITE_APP_NOMBRE') ?? '';

export const authDesactivada = () => leerEnv('VITE_AUTH_DISABLED') === 'true';

export const rolesSimulados = (): string[] => (leerEnv('VITE_AUTH_DISABLED_ROLES') ?? '')
    .split(',')
    .map(rol => rol.trim())
    .filter(Boolean);

export const urlApi = (ruta: string) => `${(leerEnv('VITE_API_BASE_URL') ?? '').replace(/\/$/, '')}/api/${ruta}`;
