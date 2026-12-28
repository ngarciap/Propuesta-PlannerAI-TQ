import { useState, type FormEvent } from 'react';
import { Chart } from '../../../components/Common/Chart';
import { Icon } from '../../../components/Common/Icon';
import { IconoAsistente } from '../../../components/Common/IconoAsistente';
import { opcionDesdeEspecificacion } from '../services/chartOptions';
import { formatear } from '../services/formato';
import type { AccionAsistente, VariableFila } from '../types/planeacion.types';
import { useAsistente, type EstadoPropuesta, type PropuestaEnCurso } from './useAsistente';
import { useVoz } from './useVoz';

const SUGERENCIAS = [
    '¿Cómo está el mercado y la competencia?',
    '¿Por qué el forecast da eso?',
    'Fija la participación de Marca A en 18 %',
    '¿Es viable la participación de Marca B?',
];
const SEMAFORO = {
    verde: 'bg-success-soft text-success-fore', amarillo: 'bg-warning-soft text-warning-fore', rojo: 'bg-error-soft text-error-fore',
};
const AGENTE: Record<AccionAsistente['agente'], string> = { orquestador: 'Orquestador', analista: 'Analista', planificador: 'Planificador' };
const HERRAMIENTA: Record<string, string> = {
    consultar_mercado: 'Consultar mercado', analizar_competidores: 'Analizar competidores', explicar_forecast: 'Explicar forecast',
    evaluar_viabilidad: 'Evaluar viabilidad', calcular_cobertura_historica: 'Calcular cobertura histórica', fijar_celdas: 'Fijar celdas',
    copiar_forecast: 'Copiar forecast', fijar_restriccion: 'Fijar meta', redistribuir_marcas: 'Redistribuir marcas',
    cambiar_modo_calculo: 'Cambiar modo de cálculo', registrar_evento: 'Registrar evento', pedir_dato: 'Pedir dato', conversar: 'Conversar',
};
const quienes = (acciones: AccionAsistente[]) =>
    [...new Set(acciones.map((a) => `${AGENTE[a.agente]} → ${HERRAMIENTA[a.herramienta] ?? a.herramienta}`))].join(' · ');
const ESTADO: Record<EstadoPropuesta, string> = {
    pendiente: 'Pendiente de revisión', invalida: 'Inválida', aplicada: 'Aplicada', rechazada: 'Rechazada', revertida: 'Revertida',
};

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
            {!item.compacta && <p className="mt-1 text-sm text-gray-fore">{propuesta.razonamiento}</p>}
            {propuesta.simulacion.errores.map((e) => <p key={e} className="mt-1 text-sm text-error-fore">{e}</p>)}
            {!item.compacta && propuesta.simulacion.impactos.length > 0 && (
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

export function PanelAsistente({ onCerrar }: { onCerrar: () => void }) {
    const { contexto, mensajes, pensando, enviar, propuestas, aprobar, rechazar, revertir, fijar, error, setError } = useAsistente();
    const [texto, setTexto] = useState('');
    const [leer, setLeer] = useState(false);
    const voz = useVoz(setTexto, async (mensaje) => {
        setTexto('');
        return (await enviar(mensaje))?.texto ?? null;
    });

    const mandar = async (mensaje: string) => {
        if (!mensaje.trim() || pensando || !contexto) return;
        voz.detener();
        setTexto('');
        const respuesta = await enviar(mensaje);
        if (respuesta && leer) voz.hablar(respuesta.texto);
    };
    const alEnviar = (e: FormEvent) => { e.preventDefault(); void mandar(texto); };

    return (
        <section data-testid="asistente-panel" className="flex h-full flex-col bg-white">
            <div className="flex items-center justify-between border-b border-gray-soft px-4 py-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-primary-fore">
                    <IconoAsistente size={20} /> Asistente
                </h2>
                <button type="button" onClick={onCerrar} aria-label="Cerrar el asistente" data-testid="asistente-cerrar"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-gray hover:bg-gray-soft">
                    <Icon name="close" size={20} />
                </button>
            </div>
            <p data-testid="asistente-contexto" className="border-b border-gray-soft bg-gray-pale px-4 py-2 text-xs text-gray-fore">
                {contexto
                    ? `Plan: ${contexto.pais} · ${contexto.linea} · ${contexto.tipo_venta} · ${contexto.ano}`
                    : 'Abra Planeación desde SOMóvil o Planeación Tabular para elegir el plan sobre el que trabajo.'}
            </p>
            {error && (
                <div role="alert" data-testid="asistente-error" className="flex items-start justify-between gap-2 bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="asistente-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            <div data-testid="asistente-conversacion" className="flex-1 space-y-3 overflow-auto p-4" aria-live="polite">
                {mensajes.length === 0 && contexto && (
                    <div className="flex flex-wrap gap-2">
                        {SUGERENCIAS.map((s, i) => (
                            <button key={s} type="button" onClick={() => void mandar(s)} data-testid={`asistente-sugerencia-${i}`}
                                className="rounded-full border border-primary-soft px-3 py-1 text-xs text-primary hover:bg-primary-pale">{s}</button>
                        ))}
                    </div>
                )}
                {mensajes.map((m, i) => (
                    <div key={i} data-testid={`asistente-mensaje-${i}`} className={m.autor === 'planner' ? 'text-right' : ''}>
                        {!!m.respuesta?.acciones.length && (
                            <p data-testid={`asistente-mensaje-${i}-agente`} className="mb-0.5 text-xs text-gray">{quienes(m.respuesta.acciones)}</p>
                        )}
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
                            return item && <TarjetaPropuesta item={item} onAprobar={() => void aprobar(item.id)}
                                onRechazar={() => rechazar(item.id)} onRevertir={() => revertir(item.id)} />;
                        })()}
                        {m.respuesta?.graficos.map((g) => (
                            <div key={g.vista} className="mt-2">
                                <Chart option={opcionDesdeEspecificacion(g)} className="h-64" data-testid={`asistente-grafico-${g.vista}`} />
                                <button type="button" data-testid={`asistente-fijar-${g.vista}`} onClick={() => fijar(g)}
                                    className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline">
                                    <Icon name="push_pin" size={14} /> Fijar en mis dashboards
                                </button>
                            </div>
                        ))}
                    </div>
                ))}
                {pensando && <p data-testid="asistente-pensando" className="text-sm text-gray">Analizando…</p>}
            </div>
            {(voz.conversando || voz.escuchando || voz.error) && (
                <p data-testid="asistente-voz-estado" className="px-4 text-xs text-gray">
                    {voz.error ?? (voz.hablando ? 'Hablando…' : pensando ? 'Pensando…' : voz.conversando ? 'Escuchando… se envía sola al callar.'
                        : 'Escuchando… revise el texto y presione Enviar.')}
                </p>
            )}
            <form onSubmit={alEnviar} className="flex items-center gap-2 border-t border-gray-soft p-3">
                <button type="button" data-testid="asistente-microfono" disabled={!voz.soportado || !contexto || voz.conversando}
                    onClick={voz.escuchando ? voz.detener : voz.escuchar} aria-pressed={voz.escuchando}
                    aria-label={voz.escuchando ? 'Dejar de escuchar' : 'Dictar por voz'}
                    title={voz.soportado ? 'Dictar por voz' : 'Este navegador no permite dictar por voz; use Chrome o Edge.'}
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${voz.escuchando ? 'bg-error-soft text-error-fore' : 'text-gray hover:bg-gray-soft'}`}>
                    <Icon name={voz.escuchando ? 'stop_circle' : 'mic'} size={20} />
                </button>
                <button type="button" data-testid="asistente-conversar" disabled={!voz.soportado || !contexto}
                    onClick={voz.conversando ? voz.terminar : voz.conversar} aria-pressed={voz.conversando}
                    aria-label={voz.conversando ? 'Terminar la conversación por voz' : 'Conversar por voz'}
                    title={voz.soportado ? 'Conversar por voz, sin teclado' : 'Este navegador no permite la voz; use Chrome o Edge.'}
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${voz.conversando ? 'bg-primary-pale text-primary' : 'text-gray hover:bg-gray-soft'}`}>
                    <Icon name={voz.conversando ? 'call_end' : 'record_voice_over'} size={20} />
                </button>
                {voz.hablando && (
                    <button type="button" data-testid="asistente-interrumpir" onClick={voz.interrumpir}
                        aria-label="Interrumpir la lectura" title="Interrumpir la lectura"
                        className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-gray hover:bg-gray-soft">
                        <Icon name="front_hand" size={20} />
                    </button>
                )}
                <button type="button" data-testid="asistente-leer" onClick={() => setLeer((l) => !l)} aria-pressed={leer}
                    aria-label="Leer las respuestas en voz alta" title="Leer las respuestas en voz alta"
                    className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full ${leer ? 'bg-primary-pale text-primary' : 'text-gray hover:bg-gray-soft'}`}>
                    <Icon name={leer ? 'volume_up' : 'volume_off'} size={20} />
                </button>
                <input data-testid="asistente-entrada" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500}
                    disabled={!contexto} placeholder="Pregunte o dé una instrucción…" aria-label="Mensaje para el asistente"
                    className="min-w-0 flex-1 rounded-md border border-gray-soft px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary" />
                <button type="submit" data-testid="asistente-enviar" disabled={pensando || !contexto} aria-label="Enviar"
                    className="flex h-9 flex-shrink-0 items-center gap-1 rounded-md bg-primary px-3 text-sm text-white disabled:opacity-50">
                    <Icon name="send" size={16} />
                </button>
            </form>
        </section>
    );
}
