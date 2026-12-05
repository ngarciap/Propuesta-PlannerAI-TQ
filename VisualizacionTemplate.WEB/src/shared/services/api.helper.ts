import { leerTokenAcceso } from '../../auth/tokenAcceso';
import { urlApi } from '../../core/env';

interface ApiResponse<T> {
    success: boolean;
    data: T;
    message: string;
}

const esApiResponse = (valor: unknown): valor is ApiResponse<unknown> =>
    typeof valor === 'object' && valor !== null && 'success' in valor && 'data' in valor && 'message' in valor;

function conToken(init: RequestInit): RequestInit {
    const token = leerTokenAcceso();
    const headers = new Headers(init.headers);
    if (!token || headers.has('Authorization')) return init;
    headers.set('Authorization', `Bearer ${token}`);
    return { ...init, headers };
}

async function pedir(path: string, init: RequestInit): Promise<Response> {
    const url = path.startsWith('http') || path.startsWith('/') ? path : urlApi(path);
    try {
        return await fetch(url, conToken(init));
    } catch {
        throw new Error('Error de red o CORS al conectar con el backend');
    }
}

export async function requestArchivo(path: string, init: RequestInit = {}): Promise<Blob> {
    const res = await pedir(path, init);
    if ((res.headers.get('content-type') || '').includes('text/html')) {
        throw new Error('El backend no está disponible o la URL configurada no es correcta.');
    }
    if (res.ok) return res.blob();
    const texto = await res.text().catch(() => '');
    let mensaje = texto;
    try {
        const cuerpo: unknown = JSON.parse(texto);
        if (esApiResponse(cuerpo)) mensaje = cuerpo.message;
    } catch { /* el cuerpo del error no es JSON */ }
    throw new Error(mensaje || `HTTP ${res.status}`);
}

export async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
    const res = await pedir(path, init);
    const texto = await res.text().catch(() => '');
    const tipo = res.headers.get('content-type') || '';
    if (tipo.includes('text/html') || texto.trimStart().startsWith('<!')) {
        throw new Error('El backend no está disponible o la URL configurada no es correcta.');
    }

    let cuerpo: unknown;
    try {
        cuerpo = JSON.parse(texto);
    } catch {
        throw new Error(res.ok ? 'La respuesta del backend no es JSON' : texto || `HTTP ${res.status}`);
    }

    if (esApiResponse(cuerpo)) {
        if (!cuerpo.success) throw new Error(cuerpo.message || `HTTP ${res.status}`);
        return cuerpo.data as T;
    }
    if (!res.ok) throw new Error(texto || `HTTP ${res.status}`);
    return cuerpo as T;
}

export async function requestBoolean(path: string, init: RequestInit = {}): Promise<boolean> {
    return Boolean(await requestJson<unknown>(path, init));
}
