import { useEffect, useMemo } from 'react';
import { Chart } from '../../../components/Common/Chart';
import { etiquetaMes, mostrarCifra, opcionGrafica, TRANSICION, unidad } from '../services/grafica';
import { planeacionService } from '../services/PlaneacionService';
import type { SolicitudSoMovil } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { TablaGrafica } from './TablaGrafica';
import { useInformeEditable } from './useInformeEditable';
import { usePlanes } from './usePlanes';

const pedirGrafica = (solicitud: SolicitudSoMovil) => planeacionService.grafica(solicitud);

export default function GraficaPage() {
    const {
        listas, filtros, informe: grafica, cargando, error, setError, estadoEdicion, editar, fijadosDe, pendientesDe,
        cambios, guardando, guardar, descartar, aviso,
    } = useInformeEditable(pedirGrafica, '/grafica', 'grafica', 'su participación');
    const { forecast, setForecast } = usePlanes();
    const conForecast = forecast === 'visible';
    const opcion = useMemo(() => grafica && opcionGrafica(grafica, forecast), [grafica, forecast]);
    useEffect(() => {
        if (forecast !== 'saliendo') return;
        const fin = setTimeout(() => setForecast('oculto'), TRANSICION);
        return () => clearTimeout(fin);
    }, [forecast, setForecast]);

    return (
        <div className="flex min-h-[calc(100dvh-130px)] flex-col space-y-3 p-4">
            {error && (
                <div role="alert" data-testid="grafica-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="grafica-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            {grafica && opcion && filtros && listas && (
                <>
                    <section data-testid="planeacion-grafica-filtros" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-gray-fore">
                        {([['Escenario', listas.escenario], ['País', listas.pais], ['Tipo venta', listas.tipoVenta], ['Línea', listas.linea],
                            ['Mercado', listas.mercado], ['Marca', listas.marca]] as const).map(([nombre, control]) => (
                            <span key={nombre} className="flex items-center gap-1.5">
                                <span className="font-bold">{nombre}</span>
                                <span className="rounded-md border border-lite bg-white px-2 py-1">{control}</span>
                            </span>
                        ))}
                    </section>
                    <section className="flex flex-wrap items-center gap-3 text-sm text-gray">
                        <BotonesGuardado prefijo="grafica" cambios={cambios} guardando={guardando}
                            puedeDeshacer={cambios > 0} onGuardar={() => void guardar()} onDeshacer={descartar} />
                        <button type="button" data-testid="grafica-forecast" aria-pressed={conForecast} onClick={() => setForecast(conForecast ? 'saliendo' : 'visible')}
                            className={`flex items-center gap-1.5 rounded-md border px-3 py-1 text-sm text-gray-fore transition-colors ${conForecast ? 'border-grafica-forecast bg-grafica-forecast/15' : 'border-gray-soft'}`}>
                            <span aria-hidden="true" className="h-2 w-2 rotate-45 bg-grafica-forecast" /> Visualizar forecast
                        </button>
                        <span data-testid="grafica-estado-edicion">{estadoEdicion}</span>
                    </section>
                    <section data-testid="planeacion-grafica-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando}
                        className="flex flex-1 flex-col overflow-x-auto bg-white">
                        <div className="@container flex min-w-[1600px] flex-1 flex-col pt-3">
                            <header className="flex items-end justify-between pr-[3.86%] pl-[5%] text-grafica-titulo">
                                <div>
                                    <h2 className="text-[1.25cqw]">{filtros.mercado ?? filtros.linea ?? 'Total Mercado'} - {filtros.pais}</h2>
                                    <p className="text-[1.1cqw]">Marca - Participación Pesos</p>
                                </div>
                                <span data-testid="grafica-total-ano" className="text-[1cqw] text-black">
                                    Año {grafica.ano} ({unidad(filtros.pais)}) {mostrarCifra(grafica.total_ano, 'real')}
                                </span>
                            </header>
                            <div className="relative max-h-[26cqw] min-h-[16cqw] flex-1">
                                <Chart option={opcion} data-testid="grafica-chart" className="absolute inset-0 h-full rounded-none! border-0! shadow-none!" />
                            </div>
                            <TablaGrafica grafica={grafica} conForecast={conForecast} fijadosDe={fijadosDe} pendientesDe={pendientesDe}
                                onEditar={(variable, mes, valor) => editar(variable, mes, valor)} />
                            <footer className="flex justify-between px-1 pt-3 text-[0.65cqw] text-grafica-pie">
                                <span><b>Fecha de generación</b>: {new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
                                <span><b>Cierre Mercados</b>: {etiquetaMes(`${grafica.ano}-${String(grafica.mes_corte).padStart(2, '0')}`)}</span>
                                <span><b>Fuente</b>: Mercados TQ (datos sintéticos)</span>
                            </footer>
                        </div>
                    </section>
                </>
            )}
            {aviso}
        </div>
    );
}
