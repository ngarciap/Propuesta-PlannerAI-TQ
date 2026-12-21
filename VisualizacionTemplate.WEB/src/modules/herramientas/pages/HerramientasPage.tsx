import { useEffect, useState } from 'react';
import { herramientasService } from '../services/herramientasService';
import type { Catalogo } from '../types/herramientas.types';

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
                        {catalogo.herramientas.filter((h) => h.familia === familia).map((h) => (
                            <li key={h.nombre} data-testid={`herramienta-${h.nombre}`} data-estado={h.estado}
                                className="p-4 rounded-lg border border-gray-soft bg-white">
                                <div className="flex items-center justify-between gap-2">
                                    <code className="font-semibold text-gray-fore">{h.nombre}</code>
                                    <span className={`px-2 py-0.5 text-xs font-semibold rounded-full border ${h.estado === 'disponible'
                                        ? 'bg-success-soft text-success border-success-soft' : 'bg-gray-soft text-gray border-gray-soft'}`}>
                                        {h.estado === 'disponible' ? 'Disponible' : 'Planeada'}
                                    </span>
                                </div>
                                <p className="text-sm text-gray mt-1">{h.descripcion}</p>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
