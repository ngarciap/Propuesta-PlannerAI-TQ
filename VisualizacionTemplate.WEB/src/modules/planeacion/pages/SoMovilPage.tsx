import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Select } from '../../../components/Common/Input';
import { planeacionService } from '../services/PlaneacionService';
import { formatearCifra } from '../services/formato';
import { FILAS, celda, promedioSinAtipicos, ritmos, type FilaSoMovil } from '../services/soMovil';
import type { ColumnaSoMovil, Contextos, Escenario, Operacion, SoMovil } from '../types/planeacion.types';
import { Celda } from './Cuadricula';
import { claveDePlan, usePlanes, type Planes } from './usePlanes';

const ESCENARIOS: Escenario[] = ['PPTO', '1RA. REV.', '2DA. REV.', '3RA. REV.', '4TA. REV.'];
const TODOS = '';
const UN_DECIMAL = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

interface Filtros {
    escenario: Escenario;
    pais: string;
    tipo_venta: string;
    linea: string | null;
    mercado: string | null;
}

const opciones = (valores: string[], todos?: string) =>
    [...(todos ? [{ value: TODOS, label: todos }] : []), ...valores.map((v) => ({ value: v, label: v }))];

function texto(columna: ColumnaSoMovil, fila: FilaSoMovil, valor: number | null): string {
    if (valor === null) return '';
    if (fila.tipo === 'variacion' || columna.tipo === 'variacion') return `${UN_DECIMAL.format(valor * 100)} % ∆`;
    return formatearCifra(valor, columna.tipo === 'cumplimiento' ? 'porcentaje' : 'unidades');
}

function mesesFijados(operaciones: Operacion[], mercado: string): Set<number> {
    const fijados = new Set<number>();
    for (const op of operaciones) {
        if (op.tipo !== 'fijar_celdas' || op.variable !== 'mercado' || op.entidad !== mercado) continue;
        for (const [mes, valor] of Object.entries(op.valores)) {
            if (valor === null) fijados.delete(Number(mes)); else fijados.add(Number(mes));
        }
    }
    return fijados;
}

function grupos(columnas: ColumnaSoMovil[]) {
    return columnas.reduce<{ nombre: string; ancho: number }[]>((acc, c) => {
        const ultimo = acc[acc.length - 1];
        if (ultimo?.nombre === c.grupo) ultimo.ancho += 1; else acc.push({ nombre: c.grupo, ancho: 1 });
        return acc;
    }, []);
}

export default function SoMovilPage() {
    const [planes, setPlanes] = usePlanes();
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const [filtros, setFiltros] = useState<Filtros | null>(null);
    const [informe, setInforme] = useState<SoMovil | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const planesActuales = useRef(planes);
    planesActuales.current = planes;

    const consultar = useCallback(async (f: Filtros, p: Planes) => {
        const id = ++ultimaSolicitud.current;
        setCargando(true);
        try {
            const nuevo = await planeacionService.soMovil({ ...f, planes: Object.values(p) });
            if (id === ultimaSolicitud.current) { setInforme(nuevo); setError(null); }
            return true;
        } catch (e) {
            if (id === ultimaSolicitud.current) setError((e as Error).message);
            return false;
        } finally {
            if (id === ultimaSolicitud.current) setCargando(false);
        }
    }, []);

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                const tipoVenta = c.tipos_venta.includes('Comercial') ? 'Comercial' : c.tipos_venta[0];
                setFiltros({ escenario: 'PPTO', pais: c.paises[0], tipo_venta: tipoVenta, linea: c.lineas[0], mercado: null });
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, []);

    useEffect(() => {
        if (filtros) void consultar(filtros, planesActuales.current);
    }, [filtros, consultar]);

    const porClave = useMemo(() => Object.fromEntries((informe?.columnas ?? []).map((c) => [c.clave, c])), [informe]);
    const contextoPlan = informe && filtros && informe.linea_del_mercado
        ? { pais: filtros.pais, linea: informe.linea_del_mercado, tipo_venta: filtros.tipo_venta, ano: informe.ano + 1 }
        : null;
    const operaciones = (contextoPlan && planes[claveDePlan(contextoPlan)]?.operaciones) || [];
    const fijados = filtros?.mercado ? mesesFijados(operaciones, filtros.mercado) : new Set<number>();

    const editar = async (mes: number, valor: number | null) => {
        if (!filtros?.mercado || !contextoPlan) return;
        const op: Operacion = { tipo: 'fijar_celdas', variable: 'mercado', entidad: filtros.mercado, valores: { [mes]: valor } };
        const clave = claveDePlan(contextoPlan);
        const nuevos = { ...planes, [clave]: { contexto: contextoPlan, operaciones: [...operaciones, op] } };
        if (await consultar(filtros, nuevos)) setPlanes(nuevos);
    };

    const cambiar = (cambios: Partial<Filtros>) => filtros && setFiltros({ ...filtros, ...cambios });
    const cifras = informe?.columnas.filter((c) => c.tipo === 'cifra') ?? [];
    const historicas = cifras.filter((c) => c.historica);

    return (
        <div className="space-y-4 p-4">
            <section data-testid="planeacion-somovil-filtros" data-estado={contextos ? 'listo' : 'cargando'}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-soft bg-white p-3 shadow-sm">
                {contextos && filtros && (
                    <>
                        <Select label="Escenario" data-testid="somovil-escenario" value={filtros.escenario} options={opciones(ESCENARIOS)}
                            onChange={(e) => cambiar({ escenario: e.target.value as Escenario })} />
                        <Select label="País" data-testid="somovil-pais" value={filtros.pais} options={opciones(contextos.paises)}
                            onChange={(e) => cambiar({ pais: e.target.value, mercado: null })} />
                        <Select label="Tipo venta" data-testid="somovil-tipo-venta" value={filtros.tipo_venta} options={opciones(contextos.tipos_venta)}
                            onChange={(e) => cambiar({ tipo_venta: e.target.value })} />
                        <Select label="Línea" data-testid="somovil-linea" value={filtros.linea ?? TODOS} options={opciones(contextos.lineas, '(Todas)')}
                            onChange={(e) => cambiar({ linea: e.target.value || null, mercado: null })} />
                        <Select label="Mercado" data-testid="somovil-mercado" value={filtros.mercado ?? TODOS}
                            options={opciones(informe?.mercados ?? [], '(Todos)')}
                            onChange={(e) => cambiar({ mercado: e.target.value || null })} />
                    </>
                )}
            </section>

            {error && (
                <div role="alert" data-testid="somovil-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{error}</span>
                    <button type="button" data-testid="somovil-error-cerrar" onClick={() => setError(null)} className="underline">Cerrar</button>
                </div>
            )}

            {informe && (
                <>
                    <section data-testid="planeacion-somovil-proyeccion"
                        className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-soft bg-white px-4 py-2 text-sm shadow-sm">
                        <span className="font-semibold text-gray-fore">Nueva Proyección {informe.ano + 1}</span>
                        <span data-testid="somovil-estado-edicion" className="text-gray">
                            {informe.editable
                                ? `${fijados.size} mes(es) fijado(s) en ${filtros?.mercado}; borre una cifra para volver al forecast.`
                                : 'Filtre un mercado para planear.'}
                        </span>
                        <span className="ml-auto text-gray">Corte: real hasta el mes {informe.mes_corte} de {informe.ano} · datos sintéticos</span>
                    </section>

                    <section data-testid="planeacion-somovil-informe" data-estado={cargando ? 'cargando' : 'listo'} aria-busy={cargando}
                        className="rounded-xl border border-gray-soft bg-white shadow-sm">
                        <h2 className="px-4 pt-3 text-base font-semibold text-gray-fore">MERCADO POSICIÓN UN - {informe.escenario}</h2>
                        <div className="overflow-x-auto p-2">
                            <table className="min-w-full text-sm">
                                <thead className="bg-gray-pale text-xs text-gray-fore">
                                    <tr>
                                        <th className="sticky left-0 bg-gray-pale" />
                                        {grupos(informe.columnas).map((g, i) => (
                                            <th key={i} colSpan={g.ancho} className="border-l border-gray-soft px-2 py-1 text-center">{g.nombre}</th>
                                        ))}
                                    </tr>
                                    <tr>
                                        <th className="sticky left-0 bg-gray-pale" />
                                        {informe.columnas.map((c) => <th key={c.clave} className="px-2 pt-1 text-right whitespace-nowrap">{c.titulo}</th>)}
                                    </tr>
                                    <tr>
                                        <th className="sticky left-0 bg-gray-pale px-2 text-left">Mes</th>
                                        {informe.columnas.map((c) => <th key={c.clave} className="px-2 pb-1 text-right font-normal whitespace-nowrap">{c.subtitulo}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {FILAS.map((f) => {
                                        const resumen = f.tipo === 'suma' || f.tipo === 'movil';
                                        return (
                                            <tr key={f.clave} data-testid={`somovil-fila-${f.clave}`}
                                                className={resumen ? 'bg-primary-pale font-semibold' : f.tipo === 'variacion' ? 'bg-white text-xs text-gray' : 'bg-white'}>
                                                <th scope="row" className="sticky left-0 bg-inherit px-2 py-1 text-left whitespace-nowrap">{f.etiqueta}</th>
                                                {informe.columnas.map((c) => {
                                                    const valor = celda(c, f, porClave, informe.mes_corte);
                                                    const testId = `somovil-${c.clave}-${f.clave}`;
                                                    if (c.editable && f.tipo === 'mes') {
                                                        const mes = f.meses[0] + 1;
                                                        return (
                                                            <Celda key={c.clave} testId={testId} valor={valor} variable="mercado" editable
                                                                titulo={`${f.etiqueta} ${c.subtitulo}`}
                                                                clase={fijados.has(mes) ? 'bg-primary-soft text-primary-fore font-semibold' : 'bg-accent-pale'}
                                                                onCambiar={(v) => void editar(mes, v)} />
                                                        );
                                                    }
                                                    return (
                                                        <td key={c.clave} data-testid={testId} className="px-2 py-1 text-right whitespace-nowrap">
                                                            {texto(c, f, valor)}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>

                    <section data-testid="planeacion-somovil-ritmos" className="rounded-xl border border-gray-soft bg-white shadow-sm">
                        <h2 className="px-4 pt-3 text-base font-semibold text-gray-fore">RITMOS HISTÓRICOS TRIMESTRALES</h2>
                        <div className="overflow-x-auto p-2">
                            <table className="min-w-full text-sm">
                                <thead className="bg-gray-pale text-xs text-gray-fore">
                                    <tr>
                                        <th className="px-2 py-1 text-left">Trimestre</th>
                                        <th className="px-2 text-right">PROM 5 AÑOS</th>
                                        <th className="px-2 text-right">Lím. sup.</th>
                                        <th className="px-2 text-right">Lím. inf.</th>
                                        {cifras.map((c) => <th key={c.clave} className="px-2 text-right whitespace-nowrap">{c.titulo} {c.subtitulo}</th>)}
                                    </tr>
                                </thead>
                                <tbody>
                                    {[0, 1, 2, 3].map((q) => {
                                        const prom = promedioSinAtipicos(historicas.map((c) => ritmos(c, porClave)[q]));
                                        return (
                                            <tr key={q} data-testid={`somovil-ritmo-t${q + 1}`}>
                                                <th scope="row" className="px-2 py-1 text-left">{q + 1} TRIM</th>
                                                <td data-testid={`somovil-ritmo-t${q + 1}-prom`} className="px-2 text-right font-semibold">
                                                    {formatearCifra(prom?.promedio ?? null, 'indice')}
                                                </td>
                                                <td className="px-2 text-right text-gray">{formatearCifra(prom?.superior ?? null, 'indice')}</td>
                                                <td className="px-2 text-right text-gray">{formatearCifra(prom?.inferior ?? null, 'indice')}</td>
                                                {cifras.map((c) => (
                                                    <td key={c.clave} className="px-2 text-right">{formatearCifra(ritmos(c, porClave)[q], 'indice')}</td>
                                                ))}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </section>
                </>
            )}
        </div>
    );
}
