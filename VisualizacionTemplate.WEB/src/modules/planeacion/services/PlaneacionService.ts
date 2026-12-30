import { BaseRepository } from '../../../core/repository/BaseRepository';
import { urlApi } from '../../../core/env';
import { requestJson } from '../../../shared/services/api.helper';
import type {
    Bloque, Chat, Contexto, Contextos, Encargo, Escenario, EspecificacionGrafico, EvaluacionViabilidad, Grafica, Operacion, OrigenVoz, PlanDeContexto, PlanGuardado, RespuestaAsistente, Simulacion, SoMovil, SolicitudSoMovil, SolicitudViabilidad, TurnoAnterior, Vista,
} from '../types/planeacion.types';

const MAX_POR_CHAT = 200;

class PlaneacionRepository extends BaseRepository<never> {
    constructor() {
        super('Planeacion');
    }

    private enviar<R>(ruta: string, cuerpo: unknown): Promise<R> {
        return requestJson<R>(`${this.baseUrl}/${ruta}`, {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify(cuerpo),
        });
    }

    contextos(): Promise<Contextos> {
        return requestJson<Contextos>(`${this.baseUrl}/contextos`, { headers: this.getAuthHeaders() });
    }

    calcular(contexto: Contexto, operaciones: Operacion[]): Promise<Bloque> {
        return this.enviar('calcular', { contexto, operaciones });
    }

    simular(contexto: Contexto, operaciones: Operacion[], propuesta: Operacion[]): Promise<Simulacion> {
        return this.enviar('simular', { contexto, operaciones, propuesta });
    }

    tablero(contexto: Contexto, operaciones: Operacion[], vista: Vista, entidad?: string): Promise<EspecificacionGrafico> {
        return this.enviar('tablero', { contexto, operaciones, vista, entidad });
    }

    soMovil(solicitud: SolicitudSoMovil): Promise<SoMovil> {
        return this.enviar('so-movil', solicitud);
    }

    grafica(solicitud: SolicitudSoMovil): Promise<Grafica> {
        return this.enviar('grafica', solicitud);
    }

    viabilidad(solicitud: SolicitudViabilidad): Promise<EvaluacionViabilidad> {
        return this.enviar('viabilidad', solicitud);
    }

    planes(): Promise<PlanGuardado[]> {
        return requestJson<PlanGuardado[]>(`${this.baseUrl}/planes`, { headers: this.getAuthHeaders() });
    }

    guardarPlanes(planes: PlanGuardado[]): Promise<PlanGuardado[]> {
        return requestJson<PlanGuardado[]>(`${this.baseUrl}/planes`, {
            method: 'PUT',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ planes }),
        });
    }

    chats(): Promise<Chat[]> {
        return requestJson<Chat[]>(urlApi('Asistente/conversaciones'), { headers: this.getAuthHeaders() });
    }

    guardarChat({ id, titulo, mensajes, propuestas }: Chat): Promise<null> {
        return requestJson<null>(urlApi(`Asistente/conversaciones/${id}`), {
            method: 'PUT',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ titulo, mensajes: mensajes.slice(-MAX_POR_CHAT), propuestas: propuestas.slice(0, MAX_POR_CHAT) }),
        });
    }

    eliminarChat(id: string): Promise<null> {
        return requestJson<null>(urlApi(`Asistente/conversaciones/${id}`), { method: 'DELETE', headers: this.getAuthHeaders() });
    }

    mensaje(
        contexto: Contexto | null, operaciones: Operacion[], mensaje: string,
        pantalla?: { mercado: string | null; marca?: string; escenario: Escenario | null; planes?: PlanDeContexto[]; historial?: TurnoAnterior[]; voz?: OrigenVoz; encargos?: Encargo[] },
    ): Promise<RespuestaAsistente> {
        return requestJson<RespuestaAsistente>(urlApi('Asistente/mensaje'), {
            method: 'POST',
            headers: this.getAuthHeaders(),
            body: JSON.stringify({ ...(contexto && { contexto }), operaciones, mensaje, ...(pantalla?.voz && { voz: pantalla.voz }), ...(pantalla?.encargos && { encargos: pantalla.encargos }), ...(pantalla?.mercado && { mercado: pantalla.mercado }), ...(pantalla?.marca && { marca: pantalla.marca }), ...(pantalla?.escenario && { escenario: pantalla.escenario }), ...(pantalla?.planes && { planes: pantalla.planes }), ...(pantalla?.historial && { historial: pantalla.historial }) }),
        });
    }
}

export const planeacionService = new PlaneacionRepository();
