import { useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../../../components/Common/Icon';
import { formatear, interpretar } from '../services/formato';
import type {
    Bloque, Entidad, EstadoCelda, Fila, MarcaDeMercado, MetodoTiempo, Operacion, Periodo, VariableEditable, VariableFila,
} from '../types/planeacion.types';

const NOMBRES: Record<VariableFila, string> = {
    mercado: 'Mercado', participacion: 'Participación', evacuacion: 'Evacuación', cobertura: 'Cobertura',
    colocacion: 'Colocación', inventario: 'Inventario', dias_inventario: 'Días de inventario',
};
const EDITABLES: VariableFila[] = ['mercado', 'participacion', 'evacuacion', 'cobertura'];
const PERIODOS: { id: Periodo; nombre: string }[] = [
    { id: 'T1', nombre: 'T1' }, { id: 'T2', nombre: 'T2' }, { id: 'T3', nombre: 'T3' }, { id: 'T4', nombre: 'T4' },
    { id: 'resto', nombre: 'Resto' }, { id: 'ano', nombre: 'Año' },
];
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const ESTILO: Record<EstadoCelda, string> = {
    cerrado: 'bg-gray-soft text-gray',
    fijado: 'bg-primary-pale text-primary-fore font-semibold',
    restriccion: 'bg-accent-pale text-accent-fore',
    calculado: 'text-gray-fore',
};
const METODOS: { id: MetodoTiempo; nombre: string }[] = [
    { id: 'estacionalidad', nombre: 'Estacionalidad histórica' },
    { id: 'forecast', nombre: 'Forma del forecast' },
    { id: 'iguales', nombre: 'Partes iguales' },
];

export interface FormatoCelda {
    mostrar: (valor: number | null) => string;
    leer: (texto: string) => number | null;
}

type Direccion = 'arriba' | 'abajo' | 'izquierda' | 'derecha';
const FLECHAS: Record<string, Direccion> = { ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha' };
const OPUESTA: Record<Direccion, Direccion> = { arriba: 'abajo', abajo: 'arriba', izquierda: 'derecha', derecha: 'izquierda' };

export interface Navegacion {
    columna: string;
    siguiente: Direccion;
}

function celdaVecina(celda: HTMLElement, direccion: Direccion): HTMLElement | undefined {
    const enFila = direccion === 'izquierda' || direccion === 'derecha';
    const celdas = [...celda.closest(enFila ? 'tr' : 'table')!.querySelectorAll<HTMLElement>('td[data-columna]')]
        .filter((c) => enFila || c.dataset.columna === celda.dataset.columna);
    return celdas[celdas.indexOf(celda) + (direccion === 'abajo' || direccion === 'derecha' ? 1 : -1)];
}

interface CeldaProps {
    testId: string;
    valor: number | null;
    variable: VariableFila;
    editable: boolean;
    clase: string;
    titulo?: string;
    base?: string;
    formato?: FormatoCelda;
    compacta?: boolean;
    navegacion?: Navegacion;
    onCambiar: (valor: number | null) => void;
}

export function Celda({ testId, valor, variable, editable, clase, titulo, base = 'px-2 py-1 text-right text-sm whitespace-nowrap', formato, compacta = false, navegacion, onCambiar }: CeldaProps) {
    const mostrar = formato?.mostrar ?? ((v: number | null) => formatear(v, variable));
    const leer = formato?.leer ?? ((t: string) => interpretar(t, variable));
    const [editando, setEditando] = useState(false);
    const [texto, setTexto] = useState('');
    const [textoInicial, setTextoInicial] = useState('');
    const [invalido, setInvalido] = useState(false);

    const empezar = () => {
        if (!editable) return;
        const actual = valor === null ? '' : mostrar(valor).replace(' %', '');
        setTexto(actual);
        setTextoInicial(actual);
        setInvalido(false);
        setEditando(true);
    };
    const confirmar = () => {
        // Se compara con el texto al abrir: lo que se ve está redondeado y el valor puede recalcularse con la celda abierta.
        if (texto === textoInicial) { setEditando(false); return true; }
        const nuevo = leer(texto);
        if (Number.isNaN(nuevo)) { setInvalido(true); return false; }
        setEditando(false);
        if (nuevo !== valor) onCambiar(nuevo);
        return true;
    };
    const direccionDe = (e: KeyboardEvent<HTMLInputElement>): Direccion | undefined => {
        if (!navegacion || e.ctrlKey || e.metaKey || e.altKey) return undefined;
        if (e.key === 'Enter') return e.shiftKey ? OPUESTA[navegacion.siguiente] : navegacion.siguiente;
        const { selectionStart, selectionEnd, value } = e.currentTarget;
        const todoSeleccionado = selectionStart === 0 && selectionEnd === value.length;
        const flecha = e.shiftKey ? undefined : FLECHAS[e.key];
        return flecha === 'arriba' || flecha === 'abajo' || todoSeleccionado ? flecha : undefined;
    };
    const teclas = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Escape') setEditando(false);
        const direccion = direccionDe(e);
        if (!direccion && e.key !== 'Enter') return;
        e.preventDefault();
        const vecina = direccion && celdaVecina(e.currentTarget.closest('td')!, direccion);
        if (e.key !== 'Enter' && !vecina) return;
        if (confirmar()) vecina?.click();
    };

    if (editando) {
        return (
            <td data-testid={testId} data-columna={navegacion?.columna} className={compacta ? 'p-0' : 'px-1 py-0.5'}>
                <input
                    data-testid={`${testId}-input`}
                    autoFocus
                    aria-label={titulo}
                    aria-invalid={invalido}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                    onFocus={(e) => { if (navegacion) e.currentTarget.select(); }}
                    onBlur={confirmar}
                    onKeyDown={teclas}
                    className={`${compacta ? 'block h-[1.1cqw] w-full border text-center' : 'w-20 rounded border px-1 py-0.5 text-right text-sm'} ${invalido ? 'border-error-fore' : 'border-primary'}`}
                />
            </td>
        );
    }
    return (
        <td
            data-testid={testId}
            data-columna={editable ? navegacion?.columna : undefined}
            title={titulo}
            tabIndex={editable ? 0 : undefined}
            onClick={empezar}
            onKeyDown={(e) => { if (e.key === 'Enter') empezar(); }}
            className={`${base} ${clase} ${editable ? 'cursor-text hover:ring-1 hover:ring-primary' : ''}`}
        >
            {mostrar(valor)}
        </td>
    );
}

interface CuadriculaProps {
    bloque: Bloque;
    cargando: boolean;
    pendientes: Operacion[];
    guardado: ReactNode;
    onAplicar: (operaciones: Operacion[]) => void;
    onMarcasFoco: () => void;
}

export const PENDIENTE = 'bg-pending-soft';

const claveDeCelda = (variable: VariableFila, { mercado, entidad }: Entidad, mes: number | string) => `${variable}|${mercado ?? ''}|${entidad}|${mes}`;

export function Cuadricula({ bloque, cargando, pendientes, guardado, onAplicar, onMarcasFoco }: CuadriculaProps) {
    const [metodo, setMetodo] = useState<MetodoTiempo>('estacionalidad');
    const sinGuardar = useMemo(() => new Set(pendientes.flatMap((op) => (op.tipo === 'fijar_celdas'
        ? Object.keys(op.valores).map((mes) => claveDeCelda(op.variable, op, mes)) : []))), [pendientes]);
    const entidadDe = (f: Fila) => (f.tipo === 'marca' ? { mercado: bloque.marcas[f.entidad].mercado, entidad: bloque.marcas[f.entidad].marca } : { entidad: f.entidad });
    const alertas = new Map(bloque.alertas.map((a) => [`${a.marca}|${a.mes}`, a]));
    const editable = (f: Fila) => f.tipo !== 'linea' && EDITABLES.includes(f.variable);

    const fijarMes = (f: Fila, mes: number, valor: number | null) =>
        onAplicar([{ tipo: 'fijar_celdas', variable: f.variable as VariableEditable, ...entidadDe(f), valores: { [mes]: valor } }]);
    const fijarPeriodo = (f: Fila, periodo: Periodo, valor: number | null) => {
        if (valor === null) return;
        onAplicar([{ tipo: 'fijar_restriccion', variable: f.variable as VariableEditable, ...entidadDe(f), periodo, valor, metodo }]);
    };
    const cambiarModo = ({ mercado, marca }: MarcaDeMercado, deriva: 'participacion' | 'evacuacion') =>
        onAplicar([{ tipo: 'cambiar_modo', mercado, entidad: marca, deriva, meses: [] }]);

    const filaDeDatos = (f: Fila) => {
        const id = f.clave.replace(/[|\s]+/g, '-').toLowerCase();
        return (
            <tr key={f.clave} data-testid={`fila-${id}`} className="border-t border-gray-soft">
                <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-1 text-left text-sm font-normal text-gray-fore whitespace-nowrap">
                    {f.tipo === 'mercado' ? `Mercado · ${f.entidad}` : NOMBRES[f.variable]}
                </th>
                {f.valores.map((v, i) => {
                    const alerta = f.variable === 'dias_inventario' ? alertas.get(`${f.entidad}|${i + 1}`) : undefined;
                    const pendiente = sinGuardar.has(claveDeCelda(f.variable, entidadDe(f), i + 1));
                    return (
                        <Celda
                            key={i}
                            testId={`celda-${id}-${i + 1}`}
                            valor={v}
                            variable={f.variable}
                            editable={editable(f) && f.estados[i] !== 'cerrado'}
                            clase={alerta ? 'bg-warning-soft text-warning-fore' : pendiente ? PENDIENTE : ESTILO[f.estados[i]] ?? ''}
                            titulo={alerta
                                ? `Fuera del rango histórico (${alerta.minimo} a ${alerta.maximo} días)`
                                : `${NOMBRES[f.variable]} ${MESES[i]} · ${pendiente ? 'sin guardar' : f.estados[i]}`}
                            onCambiar={(valor) => fijarMes(f, i + 1, valor)}
                        />
                    );
                })}
                {PERIODOS.map((p) => (
                    <Celda
                        key={p.id}
                        testId={`total-${id}-${p.id}`}
                        valor={f.totales[p.id]}
                        variable={f.variable}
                        editable={editable(f) && f.totales[p.id] !== null}
                        clase="bg-gray-pale font-medium"
                        titulo={`${NOMBRES[f.variable]} ${p.nombre}: escriba una cifra para repartirla en los meses`}
                        onCambiar={(valor) => fijarPeriodo(f, p.id, valor)}
                    />
                ))}
            </tr>
        );
    };

    const mercados = bloque.filas.filter((f) => f.tipo === 'mercado');
    const marcas = Object.keys(bloque.marcas);
    const linea = bloque.filas.filter((f) => f.tipo === 'linea');
    const columnas = 1 + MESES.length + PERIODOS.length;

    return (
        <section data-testid="planeacion-cuadricula" id="planeacion-cuadricula" data-estado={cargando ? 'cargando' : 'listo'}
            aria-busy={cargando} className="rounded-xl border border-gray-soft bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-3 border-b border-gray-soft px-4 py-2">
                <h2 className="text-base font-bold text-primary-fore">Cuadrícula de planeación</h2>
                <label className="flex items-center gap-2 text-sm text-gray-fore">
                    Repartir totales por
                    <select data-testid="planeacion-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value as MetodoTiempo)}
                        className="rounded-md border border-gray-soft px-2 py-1 text-sm">
                        {METODOS.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                    </select>
                </label>
                <button type="button" data-testid="planeacion-marcas-foco" onClick={onMarcasFoco}
                    className="flex items-center gap-1 rounded-md border border-primary px-3 py-1 text-sm text-primary hover:bg-primary-pale">
                    <Icon name="star" size={16} /> Marcas foco
                </button>
                {guardado}
                <span className="ml-auto flex items-center gap-3 text-xs text-gray">
                    <span className={`rounded ${PENDIENTE} px-2 py-0.5 text-gray-fore`}>Sin guardar</span>
                    <span className="rounded bg-primary-pale px-2 py-0.5 text-primary-fore">Fijado</span>
                    <span className="rounded bg-accent-pale px-2 py-0.5 text-accent-fore">Repartido</span>
                    <span className="rounded bg-gray-soft px-2 py-0.5">Real cerrado</span>
                    <span className="rounded bg-warning-soft px-2 py-0.5 text-warning-fore">Alerta de inventario</span>
                    {cargando && <span data-testid="planeacion-recalculando">Recalculando…</span>}
                </span>
            </div>
            <div className="max-h-[60vh] overflow-auto">
                <table className="min-w-full border-collapse">
                    <thead className="sticky top-0 z-20 bg-gray-pale">
                        <tr>
                            <th className="sticky left-0 z-30 bg-gray-pale px-3 py-2 text-left text-xs font-semibold text-gray-fore">Variable</th>
                            {bloque.meses.map((m, i) => (
                                <th key={m} className={`px-2 py-2 text-right text-xs font-semibold ${bloque.cerrados[i] ? 'text-gray' : 'text-gray-fore'}`}>
                                    {MESES[i]} {m.slice(2, 4)}
                                </th>
                            ))}
                            {PERIODOS.map((p) => <th key={p.id} className="px-2 py-2 text-right text-xs font-semibold text-gray-fore">{p.nombre}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {mercados.map(filaDeDatos)}
                        {marcas.map((marca) => {
                            const modos = bloque.modos[marca].filter((_, i) => !bloque.cerrados[i]);
                            const deriva = modos.length && modos.every((m) => m === 'participacion') ? 'participacion' : 'evacuacion';
                            const id = marca.replace(/\s+/g, '-').toLowerCase();
                            return [
                                <tr key={`${marca}-titulo`} data-testid={`marca-${id}`} className="border-t-2 border-gray-soft bg-secondary-pale">
                                    <td colSpan={columnas} className="px-3 py-1.5 text-sm">
                                        <span className="font-bold text-secondary-fore">{bloque.marcas[marca].marca}</span>
                                        <span className="ml-2 text-gray">{bloque.marcas[marca].mercado}</span>
                                        <label className="ml-4 text-gray-fore">
                                            Si cambia el mercado, mantener
                                            <select data-testid={`modo-${id}`} value={deriva}
                                                onChange={(e) => cambiarModo(bloque.marcas[marca], e.target.value as 'participacion' | 'evacuacion')}
                                                className="ml-2 rounded border border-gray-soft px-1 py-0.5 text-sm">
                                                <option value="evacuacion">la participación</option>
                                                <option value="participacion">la evacuación</option>
                                            </select>
                                        </label>
                                    </td>
                                </tr>,
                                ...bloque.filas.filter((f) => f.tipo === 'marca' && f.entidad === marca).map(filaDeDatos),
                            ];
                        })}
                        <tr className="border-t-2 border-gray-soft bg-secondary-pale">
                            <td colSpan={columnas} className="px-3 py-1.5 text-sm font-bold text-secondary-fore">Total línea</td>
                        </tr>
                        {linea.map(filaDeDatos)}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
