import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Icon } from '../../../components/Common/Icon';
import { Table, type Column } from '../../../components/Common/Table';
import { animado } from '../services/grafica';
import { planeacionService } from '../services/PlaneacionService';
import { claveMedida, conSupuesto, puntos, rango, razon, SEMAFORO, textoEstado, trayectoDe, VARIABLE, VEREDICTO } from '../services/viabilidad';
import type { Componente, EvaluacionViabilidad, Filtros, Medida, Semaforo, SoMovil, SolicitudSoMovil } from '../types/planeacion.types';
import { MercadoContraForecast } from './MercadoContraForecast';
import { RecorridoSoMovil } from './RecorridoSoMovil';
import { useConsulta } from './useConsulta';
import { useInformeEditable } from './useInformeEditable';

const pedirSoMovil = (solicitud: SolicitudSoMovil) => planeacionService.soMovil(solicitud);
const pedirGrafica = (solicitud: SolicitudSoMovil) => planeacionService.grafica(solicitud);

function Estado({ semaforo }: { semaforo: Semaforo | null }) {
    return (
        <span className={`rounded px-2 py-0.5 text-xs whitespace-nowrap ${semaforo ? SEMAFORO[semaforo] : 'bg-gray-soft text-gray-fore'}`}>
            {textoEstado(semaforo)}
        </span>
    );
}

const Valor = ({ medida: m }: { medida: Medida }) => <b data-destino={`${claveMedida(m)}-valor`}>{razon(m.valor)}</b>;
const Rango = ({ medida: m }: { medida: Medida }) => <span data-destino={`${claveMedida(m)}-rango`}>{rango(m)}</span>;

const columnasDe = (medidas: Medida[]): Column<Medida>[] => [
    { header: 'Variable', render: (m) => VARIABLE[m.variable] },
    { header: 'Período', accessor: 'nombre' },
    { header: 'Plan', render: (m) => <b>{razon(m.valor)}</b> },
    { header: typeof medidas[0]?.promedio === 'number' ? 'Prom. 5 años sin atípicos' : 'Referencia', render: rango },
    { header: 'Resultado', render: (m) => <Estado semaforo={m.semaforo} /> },
    ...(medidas[0]?.datos ?? []).map(({ nombre }, i): Column<Medida> => ({ header: nombre, render: (m) => razon(m.datos[i].valor) })),
];

interface Trimestre {
    nombre: string;
    medidas: Medida[];
}

function ResumenRitmos({ medidas }: { medidas: Medida[] }) {
    const variables = [...new Set(medidas.map((m) => m.variable))];
    const trimestres = [...new Set(medidas.map((m) => m.nombre))]
        .map((nombre): Trimestre => ({ nombre, medidas: medidas.filter((m) => m.nombre === nombre) }));
    const columnas: Column<Trimestre>[] = [
        { header: 'Trimestre', accessor: 'nombre' },
        ...variables.flatMap((variable, i): Column<Trimestre>[] => [
            { header: `Ritmo ${VARIABLE[variable].toLowerCase()}`, render: (t) => <Valor medida={t.medidas[i]} /> },
            { header: 'Prom. 5 años sin atípicos', render: (t) => <Rango medida={t.medidas[i]} /> },
            { header: 'Diferencia', render: (t) => puntos(t.medidas[i].diferencia) },
            { header: 'Resultado', render: (t) => <Estado semaforo={t.medidas[i].semaforo} /> },
        ]),
    ];
    return <Table columns={columnas} data={trimestres} keyField="nombre" testId="viabilidad-ritmos-resumen" />;
}

function ResumenEnLinea({ componente: { clave, medidas, lectura } }: { componente: Componente }) {
    const porMes = clave === 'mensualizacion';
    const mostradas = porMes ? medidas.filter((m) => m.semaforo && m.semaforo !== 'verde') : medidas;
    if (!mostradas.length) return <p className="text-sm text-gray-fore">{lectura}</p>;
    return (
        <ul className="flex flex-wrap gap-x-8 gap-y-2 text-sm text-gray-fore">
            {mostradas.map((m) => (
                <li key={claveMedida(m)} className="flex items-center gap-2">
                    <span>{porMes ? `${m.nombre} · ${VARIABLE[m.variable].toLowerCase()}` : VARIABLE[m.variable]}</span>
                    <Valor medida={m} />
                    <span className="text-gray">ref. <Rango medida={m} /></span>
                    <Estado semaforo={m.semaforo} />
                </li>
            ))}
        </ul>
    );
}

interface SeccionComponenteProps {
    componente: Componente;
    soMovil: SoMovil | null;
    filtros: Filtros;
    recorriendo: boolean;
    onRecorrer: (clave: Componente['clave']) => void;
    onTerminar: () => void;
}

function SeccionComponente({ componente: c, soMovil, filtros, recorriendo, onRecorrer, onTerminar }: SeccionComponenteProps) {
    const seccion = useRef<HTMLElement>(null);
    const trayecto = useMemo(() => trayectoDe(c), [c]);
    return (
        <section ref={seccion} data-testid={`viabilidad-${c.clave}`} className="relative space-y-2 border-t border-gray-soft pt-4">
            <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-primary-fore">{c.titulo}</h2>
                <Estado semaforo={c.semaforo} />
                {trayecto && soMovil && (
                    <button type="button" data-testid={`viabilidad-${c.clave}-recorrer`} onClick={() => onRecorrer(c.clave)}
                        className="ml-auto flex items-center gap-1 text-sm text-primary hover:underline">
                        <Icon name="zoom_in" size={16} /> Ver en SOMóvil
                    </button>
                )}
            </div>
            {c.clave === 'ritmos' ? <ResumenRitmos medidas={c.medidas} /> : <ResumenEnLinea componente={c} />}
            <details data-testid={`viabilidad-${c.clave}-datos`}>
                <summary data-testid={`viabilidad-${c.clave}-ver-datos`} className="w-fit cursor-pointer text-sm text-primary">Ver datos</summary>
                <div className="pt-2">
                    <Table columns={columnasDe(c.medidas)} data={c.medidas.map((m) => ({ ...m, clave: claveMedida(m) }))} keyField="clave" testId={`viabilidad-${c.clave}-tabla`} />
                </div>
            </details>
            {recorriendo && trayecto && soMovil && (
                <RecorridoSoMovil trayecto={trayecto} informe={soMovil} filtros={filtros} seccion={seccion} onTerminar={onTerminar} />
            )}
        </section>
    );
}

type Informe = EvaluacionViabilidad & { solicitud: SolicitudSoMovil };

export default function ViabilidadPage() {
    const [parametros, setParametros] = useSearchParams();
    const pedida = Number(parametros.get('participacion') || Number.NaN);
    const supuesto = pedida >= 0 && pedida <= 100 ? pedida / 100 : null;
    const marcaSupuesta = parametros.get('marca');
    const pedir = useCallback(async (solicitud: SolicitudSoMovil): Promise<Informe> => {
        if (supuesto === null || !solicitud.marca || solicitud.marca !== marcaSupuesta) return { ...await planeacionService.viabilidad(solicitud), solicitud };
        const evaluacion = await planeacionService.viabilidad({ ...solicitud, participacion: supuesto });
        if (!evaluacion.linea_del_mercado) return { ...evaluacion, solicitud };
        const planes = conSupuesto(solicitud, supuesto, evaluacion.linea_del_mercado, evaluacion.ano + 1);
        return { ...evaluacion, solicitud: { ...solicitud, planes } };
    }, [supuesto, marcaSupuesta]);
    const { listas, filtros, informe: evaluacion, cargando, error, setError, cambios, aviso } = useInformeEditable(pedir, '/viabilidad', 'viabilidad', '');
    const evaluada = evaluacion?.componentes.length ? evaluacion.solicitud : null;
    const { datos: soMovil, error: errorSoMovil } = useConsulta(pedirSoMovil, evaluada);
    const { datos: grafica, error: errorGrafica } = useConsulta(pedirGrafica, evaluada);
    const [recorrido, setRecorrido] = useState<Componente['clave'] | null>(() => (animado() ? 'ritmos' : null));
    const terminar = useCallback(() => setRecorrido(null), []);
    const [filtrosVistos, setFiltrosVistos] = useState(filtros);
    if (filtros !== filtrosVistos) {
        setFiltrosVistos(filtros);
        if (filtrosVistos) setRecorrido(null);
    }
    const conElSupuesto = supuesto !== null && filtros?.marca === marcaSupuesta;
    const veredicto = evaluacion?.veredicto && VEREDICTO[evaluacion.veredicto];

    return (
        <div className="space-y-5 p-4">
            {error && (
                <div role="alert" data-testid="viabilidad-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="viabilidad-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            {evaluacion && filtros && listas && (
                <>
                    <section data-testid="planeacion-viabilidad-filtros" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-fore">
                        {([['Escenario', listas.escenario], ['País', listas.pais], ['Tipo venta', listas.tipoVenta], ['Línea', listas.linea],
                            ['Mercado', listas.mercado], ['Marca', listas.marca]] as const).map(([nombre, control]) => (
                            <span key={nombre} className="flex items-center gap-1.5">
                                <span className="font-bold">{nombre}</span>
                                <span className="rounded-md border border-lite bg-white px-2 py-1">{control}</span>
                            </span>
                        ))}
                    </section>
                    <div data-testid="viabilidad-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando} className="space-y-6">
                        <section data-testid="planeacion-viabilidad-veredicto" aria-live="polite"
                            className={`space-y-2 rounded-lg p-4 ${veredicto ? SEMAFORO[veredicto.semaforo] : 'bg-gray-pale text-gray-fore'}`}>
                            {veredicto && (
                                <h2 data-testid="viabilidad-veredicto" className="flex items-center gap-2 text-xl font-bold">
                                    <Icon name={veredicto.icono} size={24} /> {veredicto.texto}
                                </h2>
                            )}
                            <p data-testid="viabilidad-conclusion" className="text-justify text-sm">{evaluacion.conclusion}</p>
                            <p className="text-xs">
                                Real hasta el mes {evaluacion.mes_corte} de {evaluacion.ano} · datos sintéticos
                                {cambios > 0 && ` · incluye ${cambios} cambio(s) sin guardar`}
                            </p>
                            {conElSupuesto && (
                                <button type="button" data-testid="viabilidad-quitar-supuesto" onClick={() => setParametros({}, { replace: true })}
                                    className="text-sm underline">Quitar el supuesto y evaluar el plan</button>
                            )}
                        </section>
                        {evaluacion.componentes.length > 0 && (
                            <div data-testid="planeacion-viabilidad-componentes" className="space-y-4">
                                {errorSoMovil && (
                                    <p role="alert" data-testid="viabilidad-somovil-error" className="rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                                        No se pudo mostrar el recorrido por SOMóvil: {errorSoMovil}
                                    </p>
                                )}
                                {evaluacion.componentes.map((c) => (
                                    <SeccionComponente key={c.clave} componente={c} soMovil={soMovil} filtros={filtros} recorriendo={recorrido === c.clave}
                                        onRecorrer={setRecorrido} onTerminar={terminar} />
                                ))}
                            </div>
                        )}
                        {evaluacion.forecast.length > 0 && (
                            <MercadoContraForecast evaluacion={evaluacion} grafica={grafica} error={errorGrafica} filtros={filtros} enEspera={recorrido !== null}
                                supuesto={conElSupuesto ? razon(supuesto) : null} />
                        )}
                    </div>
                </>
            )}
            {aviso}
        </div>
    );
}
