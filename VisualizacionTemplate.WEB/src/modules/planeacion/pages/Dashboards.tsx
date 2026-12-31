import { useEffect, useState } from 'react';
import { Chart } from '../../../components/Common/Chart';
import { Icon } from '../../../components/Common/Icon';
import { opcionDesdeEspecificacion } from '../services/chartOptions';
import { planeacionService } from '../services/PlaneacionService';
import type { Bloque, Contexto, EspecificacionGrafico, Operacion, Vista } from '../types/planeacion.types';
import { usePlanes } from './usePlanes';

const CATALOGO: { id: Vista; nombre: string }[] = [
    { id: 'plan_vs_forecast', nombre: 'Plan vs. forecast' },
    { id: 'puente_colocacion', nombre: 'Puente de colocación' },
    { id: 'mercado', nombre: 'Evolución del mercado' },
    { id: 'competidores', nombre: 'Participación por competidor' },
    { id: 'inventario', nombre: 'Inventario y días de inventario' },
];

interface DashboardsProps {
    contexto: Contexto;
    operaciones: Operacion[];
    bloque: Bloque;
    fijados: EspecificacionGrafico[];
    onQuitar: (indice: number) => void;
    onVerEnCuadricula: (marca?: string) => void;
}

export function Dashboards({ contexto, operaciones, bloque, fijados, onQuitar, onVerEnCuadricula }: DashboardsProps) {
    const { dashboard: { vista, entidad }, setDashboard } = usePlanes();
    const [grafico, setGrafico] = useState<EspecificacionGrafico | null>(null);
    const [error, setError] = useState<string | null>(null);
    const marcas = Object.keys(bloque.marcas);
    const mercados = [...new Set(Object.values(bloque.marcas).map((m) => m.mercado))];
    const opciones = vista === 'inventario' ? marcas : vista === 'competidores' ? mercados : [];
    const elegida = opciones.includes(entidad) ? entidad : opciones[0];

    useEffect(() => {
        let vigente = true;
        planeacionService.tablero(contexto, operaciones, vista, elegida)
            .then((g) => { if (vigente) { setGrafico(g); setError(null); } })
            .catch((e: Error) => { if (vigente) setError(e.message); });
        return () => { vigente = false; };
    }, [contexto, operaciones, vista, elegida]);

    return (
        <section data-testid="planeacion-dashboards" className="rounded-xl border border-gray-soft bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b border-gray-soft px-4 py-2">
                <h2 className="text-base font-bold text-primary-fore">Dashboards</h2>
                <select data-testid="dashboards-vista" value={vista} onChange={(e) => setDashboard({ vista: e.target.value as Vista, entidad })}
                    aria-label="Vista" className="rounded-md border border-gray-soft px-2 py-1 text-sm">
                    {CATALOGO.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
                {opciones.length > 0 && (
                    <select data-testid="dashboards-entidad" value={elegida} onChange={(e) => setDashboard({ vista, entidad: e.target.value })}
                        aria-label="Marca o mercado" className="rounded-md border border-gray-soft px-2 py-1 text-sm">
                        {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                )}
                <button type="button" data-testid="dashboards-ver-cuadricula"
                    onClick={() => onVerEnCuadricula(vista === 'inventario' ? elegida : undefined)}
                    className="ml-auto flex items-center gap-1 text-sm text-primary hover:underline">
                    <Icon name="table_chart" size={16} /> Ver en la cuadrícula
                </button>
            </div>
            <div className="min-h-85 space-y-3 p-3">
                {error && <p data-testid="dashboards-error" className="text-sm text-error-fore">{error}</p>}
                {grafico && (
                    <>
                        <Chart option={opcionDesdeEspecificacion(grafico)} className="h-72" data-testid="dashboards-grafico" />
                        <p className="text-xs text-gray">Fuente: {grafico.fuente}</p>
                    </>
                )}
                {fijados.map((g, i) => (
                    <div key={`${g.vista}-${i}`} data-testid={`dashboards-fijado-${i}`}>
                        <Chart option={opcionDesdeEspecificacion(g)} className="h-64" />
                        <button type="button" data-testid={`dashboards-quitar-${i}`} onClick={() => onQuitar(i)}
                            className="mt-1 text-xs text-gray hover:underline">Quitar de mis dashboards</button>
                    </div>
                ))}
            </div>
        </section>
    );
}
