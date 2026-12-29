import { useEffect, useState, type ComponentType } from 'react';
import { herramientasService } from '../services/herramientasService';
import type { Catalogo } from '../types/herramientas.types';
import AnimacionNavegar from './AnimacionNavegar';

const DETALLES: Record<string, { explicacion: string; Animacion: ComponentType }> = {
    navegar: {
        explicacion: 'Lleva al Planner a otra pantalla con solo pedirlo en voz alta y deja puestos los filtros que nombre: país, línea, '
            + 'mercado, marca, tipo de venta, escenario o año. También muestra u oculta el forecast en la Gráfica y abre los dashboards '
            + 'de la Tabla. Si un nombre no coincide, propone opciones. Solo abre pantallas permitidas para su rol y no cambia cifras '
            + 'del plan. Funciona con «Hablar», en Chrome y Edge.',
        Animacion: AnimacionNavegar,
    },
};

export default function HerramientasPage() {
    const [catalogo, setCatalogo] = useState<Catalogo | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        herramientasService.obtenerCatalogo().then(setCatalogo, (e: unknown) =>
            setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo.'));
    }, []);

    if (error) return <p data-testid="herramientas-error" className="p-6 text-red">{error}</p>;
    if (!catalogo) return <p data-testid="herramientas-cargando" className="p-6 text-gray">Cargando herramientas…</p>;

    const familias = [...new Set(catalogo.herramientas.map((h) => h.familia))];

    return (
        <div className="p-6 max-w-6xl mx-auto space-y-6" data-testid="herramientas-pagina">
            <div className="pb-4 border-b border-gray-soft">
                <h1 className="text-3xl font-extrabold text-gray-fore tracking-tight">Herramientas del asistente</h1>
                <p data-testid="herramientas-resumen" className="text-gray mt-1">
                    {catalogo.total} herramientas: {catalogo.disponibles} disponibles y {catalogo.planeadas} planeadas.
                </p>
            </div>
            {familias.map((familia) => (
                <section key={familia} data-testid={`herramientas-familia-${familia}`}>
                    <h2 className="text-lg font-bold text-primary mb-3">{familia}</h2>
                    <ul className="grid gap-3 md:grid-cols-2">
                        {catalogo.herramientas.filter((h) => h.familia === familia).map((h) => {
                            const detalle = DETALLES[h.nombre];
                            return (
                            <li key={h.nombre} data-testid={`herramienta-${h.nombre}`} data-estado={h.estado} tabIndex={detalle && 0}
                                className={`p-4 rounded-lg border border-gray-soft bg-white ${detalle ? 'group' : ''}`}>
                                <div className="flex items-center justify-between gap-2">
                                    <code className="font-semibold text-gray-fore">{h.nombre}</code>
                                    <span className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${h.estado === 'disponible'
                                        ? 'bg-success-soft text-success border-success-soft' : 'bg-gray-soft text-gray border-gray-soft'}`}>
                                        {h.estado === 'disponible' ? 'Disponible' : 'Planeada'}
                                    </span>
                                </div>
                                <p className="text-sm text-gray mt-1">{h.descripcion}</p>
                                {detalle && (
                                    <div data-testid={`herramienta-detalle-${h.nombre}`}
                                        className="grid grid-rows-[0fr] invisible transition-all duration-300 motion-reduce:transition-none group-hover:grid-rows-[1fr] group-hover:visible group-focus-within:grid-rows-[1fr] group-focus-within:visible">
                                        <div className="overflow-hidden">
                                            <div className="pt-4 space-y-3">
                                                <detalle.Animacion />
                                                <p className="text-sm text-gray-fore">{detalle.explicacion}</p>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </li>
                            );
                        })}
                    </ul>
                </section>
            ))}
        </div>
    );
}
