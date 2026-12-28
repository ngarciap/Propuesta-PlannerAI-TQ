import { useEffect, useState } from 'react';
import { Icon } from '../../../components/Common/Icon';
import { configuracionService } from '../services/configuracionService';
import type { Corte } from '../types/configuracion.types';

const AUTOMATICO = '';
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mesDe = (periodo: string) => Number(periodo.slice(5));
const nombreDe = (periodo: string) => `${MESES[mesDe(periodo) - 1]} de ${periodo.slice(0, 4)}`;

function rango(desde: number, hasta: number, ano: string | number): string {
    if (desde > hasta) return 'Ninguno';
    return desde === hasta ? `${MESES[desde - 1]} de ${ano}` : `${MESES[desde - 1]} a ${MESES[hasta - 1]} de ${ano}`;
}

export default function ConfiguracionPage() {
    const [corte, setCorte] = useState<Corte | null>(null);
    const [seleccion, setSeleccion] = useState(AUTOMATICO);
    const [guardando, setGuardando] = useState(false);
    const [guardado, setGuardado] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const mostrar = (c: Corte) => {
        setCorte(c);
        setSeleccion(c.periodo ?? AUTOMATICO);
    };

    useEffect(() => {
        configuracionService.obtenerCorte().then(mostrar, (e: Error) => setError(e.message));
    }, []);

    const guardar = async (c: Corte) => {
        setGuardando(true);
        setError(null);
        try {
            mostrar(await configuracionService.guardarCorte(seleccion || null, c.version));
            setGuardado(true);
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setGuardando(false);
        }
    };

    const elegir = (valor: string) => {
        setSeleccion(valor);
        setGuardado(false);
        setError(null);
    };

    const vigente = corte && (seleccion || corte.ultimo_real);
    const opciones = corte && (corte.periodo && !corte.disponibles.includes(corte.periodo) ? [corte.periodo, ...corte.disponibles] : corte.disponibles);

    return (
        <div className="p-6 max-w-4xl mx-auto space-y-6" data-testid="configuracion-pagina">
            <div className="pb-4 border-b border-gray-soft">
                <h1 className="text-3xl font-extrabold text-gray-fore tracking-tight">Configuración meses</h1>
                <p className="text-gray mt-1">Los cambios aplican a todos los países y a todos los usuarios.</p>
            </div>
            {error && <p role="alert" data-testid="configuracion-error" className="rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">{error}</p>}
            {!corte && !error && <p data-testid="configuracion-cargando" className="text-gray">Cargando configuración…</p>}
            {corte && vigente && opciones && (
                <section data-testid="configuracion-corte" className="space-y-4 rounded-xl border border-gray-soft bg-white p-6 text-sm text-gray-fore shadow-sm">
                    <h2 className="text-lg font-bold text-primary">Corte de los reales</h2>
                    <label className="flex flex-wrap items-center gap-3">
                        <span className="font-bold">Último mes con real</span>
                        <select data-testid="configuracion-corte-periodo" value={seleccion} onChange={(e) => elegir(e.target.value)} disabled={guardando}
                            className="cursor-pointer rounded-md border border-lite bg-white px-2 py-1">
                            <option value={AUTOMATICO}>Automático (último real cargado)</option>
                            {opciones.map((p) => <option key={p} value={p}>{nombreDe(p)}</option>)}
                        </select>
                    </label>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                        <dt className="font-bold">Real</dt>
                        <dd data-testid="configuracion-corte-real">{rango(1, mesDe(vigente), vigente.slice(0, 4))}</dd>
                        <dt className="font-bold">Estimado</dt>
                        <dd data-testid="configuracion-corte-estimado">{rango(mesDe(vigente) + 1, MESES.length, vigente.slice(0, 4))}</dd>
                        <dt className="font-bold">Planeación</dt>
                        <dd data-testid="configuracion-corte-planeacion">{rango(1, MESES.length, Number(vigente.slice(0, 4)) + 1)}</dd>
                    </dl>
                    <p className="text-gray">
                        {seleccion === AUTOMATICO
                            ? 'Cada real que se carga reemplaza el estimado de ese mes.'
                            : 'El corte queda en este mes hasta que elija otro o vuelva a «Automático».'}
                    </p>
                    {vigente < corte.ultimo_real && (
                        <p data-testid="configuracion-corte-aviso" className="rounded-lg bg-pending-soft px-4 py-2">
                            Ya hay reales hasta {nombreDe(corte.ultimo_real)}: los posteriores al corte no se mostrarán.
                        </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                        <button type="button" data-testid="configuracion-corte-guardar" onClick={() => void guardar(corte)}
                            disabled={guardando || !corte.se_puede_guardar || seleccion === (corte.periodo ?? AUTOMATICO)}
                            className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-white disabled:opacity-40">
                            <Icon name="save" size={16} /> {guardando ? 'Guardando…' : 'Guardar'}
                        </button>
                        {guardado && <span role="status" data-testid="configuracion-corte-guardado" className="text-success">Corte guardado.</span>}
                        {!corte.se_puede_guardar && <span className="text-gray">Guardar no está disponible: no hay una base de datos configurada.</span>}
                        {corte.actualizado_en && (
                            <span data-testid="configuracion-corte-autor" className="text-gray">
                                Último cambio: {corte.actualizado_por}, {new Date(corte.actualizado_en).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })}
                            </span>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
