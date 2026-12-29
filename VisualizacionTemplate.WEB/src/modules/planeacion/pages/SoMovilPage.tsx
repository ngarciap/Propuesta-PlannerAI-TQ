import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useOutletContext } from 'react-router-dom';
import { planeacionService } from '../services/PlaneacionService';
import { columnasDeParticipacion, moneda } from '../services/soMovil';
import type { Filtros, SoMovil, SolicitudSoMovil } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { TablaSoMovil, type VariableSoMovil } from './TablaSoMovil';
import { useInformeEditable } from './useInformeEditable';

const pedirInforme = (solicitud: SolicitudSoMovil) => planeacionService.soMovil(solicitud);

export default function SoMovilPage() {
    const {
        listas, filtros, informe, cargando, error, setError, estadoEdicion, editar, fijadosDe, pendientesDe,
        cambios, guardando, guardar, descartar, aviso,
    } = useInformeEditable(pedirInforme, '/so-movil', 'somovil', 'su evacuación o su participación');
    const informeRef = useRef<HTMLElement>(null);
    const asistenteAbierto = useOutletContext<{ asistenteAbierto: boolean } | null>()?.asistenteAbierto ?? false;
    const hayInforme = informe !== null;

    useEffect(() => {
        const el = informeRef.current;
        if (!asistenteAbierto || !el || typeof ResizeObserver === 'undefined') return;
        const alFinal = () => { el.scrollLeft = el.scrollWidth; };
        alFinal();
        const observador = new ResizeObserver(alFinal);
        observador.observe(el);
        const fin = setTimeout(() => observador.disconnect(), 600);
        return () => { clearTimeout(fin); observador.disconnect(); };
    }, [asistenteAbierto, hayInforme]);

    const participacion = useMemo(() => (informe ? columnasDeParticipacion(informe.evacuacion, informe.columnas) : []), [informe]);

    const encabezadoConFiltros = (f: Filtros, l: NonNullable<typeof listas>): Record<string, ReactNode> => ({
        B17: <>{`MERCADO POSICIÓN UN ${moneda(f.pais)} - `}{l.escenario}</>,
        D18: l.pais,
        M18: <>{l.linea}{' › '}{l.mercado}</>,
        M19: l.marca,
        AR18: l.tipoVenta,
    });
    const encabezadoDeLectura = (titulo: string, f: Filtros): Record<string, ReactNode> => ({
        B17: `${titulo} - ${f.escenario}`, D18: f.pais, M18: `${f.linea ?? '(Todas)'} › ${f.mercado ?? '(Todos)'}`,
        M19: f.marca ?? '(Todas)', AR18: f.tipo_venta,
    });

    const tabla = (variable: VariableSoMovil, columnas: SoMovil['columnas'], encabezado: Record<string, ReactNode>, i: SoMovil) => (
        <TablaSoMovil variable={variable} columnas={columnas} revision={i.revision_visible} mesCorte={i.mes_corte} encabezado={encabezado}
            edicion={Object.fromEntries([['nueva_0', i.ano], ['nueva_1', i.ano + 1]].map(([clave, ano]) => [clave, {
                fijados: fijadosDe(variable, Number(ano)), pendientes: pendientesDe(variable, Number(ano)),
                onEditar: (mes: number, valor: number | null) => editar(variable, mes, valor, Number(ano)),
            }]))} />
    );

    return (
        <div className="space-y-3 p-4">
            {error && (
                <div role="alert" data-testid="somovil-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="somovil-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}
            {informe && filtros && listas && (
                <>
                    <section data-testid="planeacion-somovil-proyeccion" className="flex flex-wrap items-center gap-3 text-sm text-gray">
                        <BotonesGuardado prefijo="somovil" cambios={cambios} guardando={guardando}
                            puedeDeshacer={cambios > 0} onGuardar={() => void guardar()} onDeshacer={descartar} />
                        <span data-testid="somovil-estado-edicion">
                            {estadoEdicion}
                        </span>
                        <span className="ml-auto">Real hasta el mes {informe.mes_corte} de {informe.ano} · datos sintéticos</span>
                    </section>
                    <section ref={informeRef} data-testid="planeacion-somovil-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando}
                        className="space-y-6 overflow-x-auto bg-white">
                        {tabla('mercado', informe.columnas, encabezadoConFiltros(filtros, listas), informe)}
                        {tabla('participacion', participacion, encabezadoDeLectura('PARTICIPACIÓN % (EVACUACIÓN ÷ MERCADO)', filtros), informe)}
                        {tabla('evacuacion', informe.evacuacion, encabezadoDeLectura(`EVACUACIÓN POSICIÓN UN ${moneda(filtros.pais)}`, filtros), informe)}
                    </section>
                </>
            )}
            {aviso}
        </div>
    );
}
