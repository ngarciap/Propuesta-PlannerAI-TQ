import { useState, type FormEvent } from 'react';
import { Chart } from '../../../components/Common/Chart';
import { Icon } from '../../../components/Common/Icon';
import { opcionDesdeEspecificacion } from '../services/chartOptions';
import { formatear } from '../services/formato';
import type { EspecificacionGrafico, RespuestaAsistente, VariableFila } from '../types/planeacion.types';
import type { EstadoPropuesta, PropuestaEnCurso } from './usePlaneacion';

const SUGERENCIAS = [
    '¿Cómo está el mercado y la competencia?',
    '¿Por qué el forecast da eso?',
    'Fija la participación de Marca A en 18 %',
    '¿Es viable la participación de Marca B?',
];
const SEMAFORO = {
    verde: 'bg-success-soft text-success-fore', amarillo: 'bg-warning-soft text-warning-fore', rojo: 'bg-error-soft text-error-fore',
};
const ESTADO: Record<EstadoPropuesta, string> = {
    pendiente: 'Pendiente de revisión', invalida: 'Inválida', aplicada: 'Aplicada', rechazada: 'Rechazada', revertida: 'Revertida',
};

interface Mensaje {
    autor: 'planner' | 'asistente';
    texto: string;
    respuesta?: RespuestaAsistente;
    propuestaId?: number;
}

interface AsistenteProps {
    propuestas: PropuestaEnCurso[];
    onPreguntar: (mensaje: string) => Promise<{ respuesta: RespuestaAsistente; propuestaId?: number }>;
    onAprobar: (id: number) => void;
    onRechazar: (id: number) => void;
    onRevertir: (id: number) => void;
    onFijarGrafico: (grafico: EspecificacionGrafico) => void;
}

function TarjetaPropuesta({ item, onAprobar, onRechazar, onRevertir }: {
    item: PropuestaEnCurso; onAprobar: () => void; onRechazar: () => void; onRevertir: () => void;
}) {
    const { propuesta, estado } = item;
    return (
        <div data-testid={`propuesta-${item.id}`} data-estado-propuesta={estado} className="mt-2 rounded-lg border border-primary-soft bg-primary-pale p-3">
            <div className="flex items-center justify-between gap-2">
                <strong className="text-sm text-primary-fore">{propuesta.titulo}</strong>
                <span className="rounded bg-white px-2 py-0.5 text-xs text-gray-fore">{ESTADO[estado]}</span>
            </div>
            <p className="mt-1 text-sm text-gray-fore">{propuesta.razonamiento}</p>
            {propuesta.simulacion.errores.map((e) => <p key={e} className="mt-1 text-sm text-error-fore">{e}</p>)}
            {propuesta.simulacion.impactos.length > 0 && (
                <table data-testid={`propuesta-${item.id}-impactos`} className="mt-2 w-full text-xs">
                    <thead><tr className="text-gray"><th className="text-left">Qué cambia</th><th className="text-right">Año antes</th><th className="text-right">Año después</th></tr></thead>
                    <tbody>
                        {propuesta.simulacion.impactos.slice(0, 8).map((i) => (
                            <tr key={`${i.entidad}-${i.variable}`} className="border-t border-primary-soft">
                                <td>{i.entidad} · {i.variable.replace('_', ' ')}</td>
                                <td className="text-right">{formatear(i.total_antes, i.variable as VariableFila)}</td>
                                <td className="text-right font-semibold">{formatear(i.total_despues, i.variable as VariableFila)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            <div className="mt-2 flex gap-2">
                {estado === 'pendiente' && (
                    <>
                        <button type="button" data-testid={`propuesta-${item.id}-aprobar`} onClick={onAprobar}
                            className="rounded-md bg-primary px-3 py-1 text-sm text-white">Aprobar</button>
                        <button type="button" data-testid={`propuesta-${item.id}-rechazar`} onClick={onRechazar}
                            className="rounded-md border border-gray-soft bg-white px-3 py-1 text-sm text-gray-fore">Rechazar</button>
                    </>
                )}
                {estado === 'aplicada' && (
                    <button type="button" data-testid={`propuesta-${item.id}-revertir`} onClick={onRevertir}
                        className="rounded-md border border-gray-soft bg-white px-3 py-1 text-sm text-gray-fore">Revertir</button>
                )}
            </div>
        </div>
    );
}

export function Asistente({ propuestas, onPreguntar, onAprobar, onRechazar, onRevertir, onFijarGrafico }: AsistenteProps) {
    const [mensajes, setMensajes] = useState<Mensaje[]>([]);
    const [texto, setTexto] = useState('');
    const [pensando, setPensando] = useState(false);

    const enviar = async (mensaje: string) => {
        if (!mensaje.trim() || pensando) return;
        setMensajes((m) => [...m, { autor: 'planner', texto: mensaje }]);
        setTexto('');
        setPensando(true);
        try {
            const { respuesta, propuestaId } = await onPreguntar(mensaje);
            setMensajes((m) => [...m, { autor: 'asistente', texto: respuesta.texto, respuesta, propuestaId }]);
        } catch (e) {
            setMensajes((m) => [...m, { autor: 'asistente', texto: `No pude responder: ${(e as Error).message}` }]);
        } finally {
            setPensando(false);
        }
    };
    const alEnviar = (e: FormEvent) => { e.preventDefault(); void enviar(texto); };

    return (
        <section data-testid="planeacion-asistente" className="flex h-full flex-col rounded-xl border border-gray-soft bg-white shadow-sm">
            <h2 className="border-b border-gray-soft px-4 py-2 text-base font-bold text-primary-fore">Asistente</h2>
            <div data-testid="asistente-conversacion" className="flex-1 space-y-3 overflow-auto p-4" aria-live="polite">
                {mensajes.length === 0 && (
                    <div className="flex flex-wrap gap-2">
                        {SUGERENCIAS.map((s) => (
                            <button key={s} type="button" onClick={() => void enviar(s)}
                                data-testid={`asistente-sugerencia-${SUGERENCIAS.indexOf(s)}`}
                                className="rounded-full border border-primary-soft px-3 py-1 text-xs text-primary hover:bg-primary-pale">{s}</button>
                        ))}
                    </div>
                )}
                {mensajes.map((m, i) => (
                    <div key={i} data-testid={`asistente-mensaje-${i}`} className={m.autor === 'planner' ? 'text-right' : ''}>
                        <p className={`inline-block max-w-[90%] rounded-lg px-3 py-2 text-left text-sm ${m.autor === 'planner' ? 'bg-secondary-pale text-secondary-fore' : 'bg-gray-pale text-gray-fore'}`}>
                            {m.texto}
                        </p>
                        {m.respuesta?.viabilidad && (
                            <span data-testid="asistente-viabilidad" className={`ml-2 rounded px-2 py-0.5 text-xs ${SEMAFORO[m.respuesta.viabilidad.semaforo]}`}>
                                Viabilidad: {m.respuesta.viabilidad.semaforo}
                            </span>
                        )}
                        {m.propuestaId !== undefined && (() => {
                            const item = propuestas.find((p) => p.id === m.propuestaId);
                            return item && <TarjetaPropuesta item={item} onAprobar={() => onAprobar(item.id)}
                                onRechazar={() => onRechazar(item.id)} onRevertir={() => onRevertir(item.id)} />;
                        })()}
                        {m.respuesta?.graficos.map((g) => (
                            <div key={g.vista} className="mt-2">
                                <Chart option={opcionDesdeEspecificacion(g)} className="h-64" data-testid={`asistente-grafico-${g.vista}`} />
                                <button type="button" data-testid={`asistente-fijar-${g.vista}`} onClick={() => onFijarGrafico(g)}
                                    className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline">
                                    <Icon name="push_pin" size={14} /> Fijar en mis dashboards
                                </button>
                            </div>
                        ))}
                    </div>
                ))}
                {pensando && <p data-testid="asistente-pensando" className="text-sm text-gray">Analizando…</p>}
            </div>
            <form onSubmit={alEnviar} className="flex gap-2 border-t border-gray-soft p-3">
                <input data-testid="asistente-entrada" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500}
                    placeholder="Pregunte o dé una instrucción…" aria-label="Mensaje para el asistente"
                    className="flex-1 rounded-md border border-gray-soft px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                <button type="submit" data-testid="asistente-enviar" disabled={pensando}
                    className="flex items-center gap-1 rounded-md bg-primary px-3 py-2 text-sm text-white disabled:opacity-50">
                    <Icon name="send" size={16} /> Enviar
                </button>
            </form>
        </section>
    );
}
