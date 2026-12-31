import { useEffect, useState } from 'react';
import { Icon } from '../../../components/Common/Icon';
import { merService } from '../services/merService';
import type { Columna, Esquema, Tabla } from '../types/mer.types';

function FilaColumna({ columna }: { columna: Columna }) {
    const { nombre, tipo, es_pk, referencia, obligatoria } = columna;
    const color = es_pk ? 'bg-gold-soft text-gold-fore font-semibold' : referencia ? 'bg-primary-pale text-primary' : 'text-gray-fore';
    return (
        <li data-testid={`mer-columna-${nombre}`} className={`flex items-start justify-between gap-2 px-4 py-1 text-xs ${color}`}>
            <span className="min-w-0 break-words font-mono">
                {es_pk && <Icon name="key" size={14} role="img" aria-label="Llave primaria" className="mr-1 align-middle text-warning" />}
                {referencia && <Icon name="link" size={14} role="img" aria-label="Llave foránea" className="mr-1 align-middle" />}
                {nombre}
                {obligatoria && !es_pk && <span role="img" aria-label="Obligatoria" className="ml-1 font-bold text-red">*</span>}
                {referencia && <span className="block text-gray">→ {referencia}</span>}
            </span>
            <span className="shrink-0 rounded bg-gray-soft px-1.5 py-0.5 font-mono text-gray">{tipo}</span>
        </li>
    );
}

function TarjetaTabla({ tabla }: { tabla: Tabla }) {
    return (
        <article data-testid={`mer-tabla-${tabla.nombre}`} className="overflow-hidden rounded-xl border border-gray-soft bg-white shadow-sm">
            <header className="flex items-center gap-2 border-b border-gray-soft bg-primary-pale px-4 py-2">
                <Icon name="table_rows" size={18} aria-hidden className="text-primary" />
                <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-gray-fore">{tabla.nombre}</h3>
                    <p className="text-xs text-gray">
                        {tabla.columnas.length} columnas{tabla.filas !== null && ` · ${tabla.filas.toLocaleString('es-CO')} filas`}
                    </p>
                </div>
            </header>
            <ul className="py-1">{tabla.columnas.map((c) => <FilaColumna key={c.nombre} columna={c} />)}</ul>
        </article>
    );
}

export default function MerPage() {
    const [esquema, setEsquema] = useState<Esquema | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [cargando, setCargando] = useState(true);
    const [consulta, setConsulta] = useState(0);

    useEffect(() => {
        merService.obtenerEsquema()
            .then((e) => { setEsquema(e); setError(null); }, (e: Error) => { setEsquema(null); setError(e.message); })
            .finally(() => setCargando(false));
    }, [consulta]);

    const recargar = () => {
        setCargando(true);
        setConsulta((n) => n + 1);
    };

    return (
        <div className="p-6 max-w-6xl mx-auto space-y-6" data-testid="mer-pagina">
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-gray-soft pb-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-gray-fore tracking-tight">MER de la App</h1>
                    <p className="text-gray mt-1">Tablas y columnas leídas de los datos que usa la aplicación en este ambiente.</p>
                </div>
                <button type="button" data-testid="mer-recargar" onClick={recargar} disabled={cargando}
                    className="flex items-center gap-1 rounded-md bg-primary px-3 py-1 text-sm text-white disabled:opacity-40">
                    <Icon name="refresh" size={16} aria-hidden /> {cargando ? 'Cargando…' : 'Recargar'}
                </button>
            </div>
            {error && <p role="alert" data-testid="mer-error" className="rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">{error}</p>}
            {esquema && (
                <>
                    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray">
                        <span><Icon name="key" size={14} aria-hidden className="align-middle text-warning" /> Llave primaria</span>
                        <span><Icon name="link" size={14} aria-hidden className="align-middle text-primary" /> Llave foránea</span>
                        <span><span className="font-bold text-red">*</span> Obligatoria</span>
                    </p>
                    <section data-testid="mer-sql" className="space-y-3">
                        <h2 className="text-lg font-bold text-primary">SQL Server</h2>
                        {esquema.tablas
                            ? <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3">{esquema.tablas.map((t) => <TarjetaTabla key={t.nombre} tabla={t} />)}</div>
                            : <p data-testid="mer-sin-sql" className="rounded-lg bg-pending-soft px-4 py-2 text-sm text-gray-fore">No hay una base de datos SQL Server configurada en este ambiente.</p>}
                    </section>
                    <section data-testid="mer-base-plana" className="space-y-3">
                        <h2 className="text-lg font-bold text-primary">Base plana</h2>
                        {esquema.base_plana
                            ? <div className="grid items-start gap-4 md:grid-cols-2 lg:grid-cols-3"><TarjetaTabla tabla={esquema.base_plana} /></div>
                            : <p data-testid="mer-sin-base-plana" className="text-sm text-gray">Este ambiente no tiene base plana cargada.</p>}
                    </section>
                </>
            )}
        </div>
    );
}
