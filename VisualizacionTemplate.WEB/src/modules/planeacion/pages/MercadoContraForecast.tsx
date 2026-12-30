import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chart } from '../../../components/Common/Chart';
import { animado, DURACION_COMPARACION, opcionComparada, type EtapaComparacion } from '../services/grafica';
import { diferenciasDelMes, fraseDelMercado, textoDiferencia, VARIABLE } from '../services/viabilidad';
import type { EvaluacionViabilidad, Filtros, Grafica } from '../types/planeacion.types';
import { usePlanes } from './usePlanes';

const VISIBLE = 0.7;
const PAUSA = 300;

interface MercadoContraForecastProps {
    evaluacion: EvaluacionViabilidad;
    grafica: Grafica | null;
    error: string | null;
    filtros: Filtros;
    enEspera: boolean;
    supuesto: string | null;
}

export function MercadoContraForecast({ evaluacion, grafica, error, filtros, enEspera, supuesto }: MercadoContraForecastProps) {
    const { setForecast } = usePlanes();
    const lugar = useRef<HTMLDivElement>(null);
    const [aLaVista, setALaVista] = useState(() => typeof IntersectionObserver === 'undefined');
    const [etapa, setEtapa] = useState<EtapaComparacion>(() => (animado() ? 'espera' : 'completa'));
    const hayGrafica = grafica !== null;
    const opcion = useMemo(() => grafica && opcionComparada(grafica, filtros.marca, diferenciasDelMes(evaluacion.forecast_mensual), etapa),
        [grafica, filtros.marca, evaluacion.forecast_mensual, etapa]);

    useEffect(() => {
        if (!lugar.current || typeof IntersectionObserver === 'undefined') return;
        const observador = new IntersectionObserver(([{ intersectionRatio }]) => {
            if (intersectionRatio >= VISIBLE) setALaVista(true);
            else if (intersectionRatio === 0) {
                setALaVista(false);
                if (animado()) setEtapa('espera');
            }
        }, { threshold: [0, VISIBLE] });
        observador.observe(lugar.current);
        return () => observador.disconnect();
    }, [error]);

    useEffect(() => {
        if (!hayGrafica || !aLaVista || enEspera || etapa === 'completa') return;
        const fin = setTimeout(() => setEtapa(etapa === 'espera' ? 'entrando' : 'completa'), etapa === 'espera' ? PAUSA : DURACION_COMPARACION);
        return () => clearTimeout(fin);
    }, [hayGrafica, aLaVista, enEspera, etapa]);

    return (
        <section data-testid="planeacion-viabilidad-forecast" className="space-y-2 border-t border-gray-soft pt-4">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="text-base font-bold text-primary-fore">Mercado contra forecast</h2>
                <Link to="/grafica" data-testid="viabilidad-abrir-grafica" onClick={() => setForecast('visible')} className="text-sm text-primary hover:underline">Abrir en Gráfica</Link>
            </div>
            <p data-testid="viabilidad-forecast-frase" className="text-sm text-gray-fore">{fraseDelMercado(evaluacion)} Es informativo: no cambia el veredicto.</p>
            {error && <p role="alert" data-testid="viabilidad-grafica-error" className="rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">No se pudo cargar la gráfica: {error}</p>}
            {!error && (
                <div ref={lugar} data-testid="viabilidad-grafica-etapa" data-etapa={etapa} className="overflow-x-auto">
                    <div className="h-[400px] min-w-[760px]">
                        {opcion && <Chart option={opcion} data-testid="viabilidad-grafica" className="h-full rounded-none! border-0! shadow-none!" />}
                    </div>
                </div>
            )}
            <p data-testid="viabilidad-forecast-otras" className="text-sm text-gray-fore">
                Diferencia del año en lo demás: {evaluacion.forecast.filter((f) => f.variable !== 'mercado')
                    .map((f) => `${VARIABLE[f.variable].toLowerCase()} ${textoDiferencia(f)}`).join(' · ')}.
                {supuesto && ` Incluye la participación supuesta de ${supuesto}.`}
            </p>
        </section>
    );
}
