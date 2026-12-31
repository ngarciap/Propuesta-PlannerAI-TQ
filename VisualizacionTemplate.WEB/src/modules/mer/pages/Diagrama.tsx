import type { Tabla } from '../types/mer.types';

const ANCHO = 1080;
const ANCHO_CAJA = 240;
const ENCABEZADO = 30;
const FILA = 22;
const SEPARACION = 24;
const COLUMNAS_X = { izquierda: 1, centro: (ANCHO - ANCHO_CAJA) / 2, derecha: ANCHO - ANCHO_CAJA - 1 };
const COLORES = ['text-primary', 'text-warning', 'text-purple', 'text-success', 'text-berry', 'text-accent'];

interface Caja { nombre: string; filas: string[]; x: number; y: number }
interface Relacion { tabla: string; columna: string; destino: string; referida: string }

const alto = (filas: string[]) => ENCABEZADO + filas.length * FILA + 6;
const yDeFila = (caja: Caja, columna: string) => caja.y + ENCABEZADO + (caja.filas.indexOf(columna) + 0.5) * FILA;

function apilar(tablas: { nombre: string; filas: string[] }[], x: number, altoTotal: number): Caja[] {
    const ocupado = tablas.reduce((suma, t) => suma + alto(t.filas) + SEPARACION, -SEPARACION);
    let y = (altoTotal - ocupado) / 2;
    return tablas.map((t) => {
        const caja = { ...t, x, y };
        y += alto(t.filas) + SEPARACION;
        return caja;
    });
}

function distribuir(tablas: Tabla[]) {
    const relaciones: Relacion[] = tablas.flatMap((t) => t.columnas.flatMap((c) => {
        if (!c.referencia) return [];
        const [destino, referida] = c.referencia.split('.');
        return [{ tabla: t.nombre, columna: c.nombre, destino, referida }];
    }));
    const participan = tablas.map((t) => ({
        nombre: t.nombre,
        filas: t.columnas.map((c) => c.nombre).filter((c) =>
            relaciones.some((r) => (r.tabla === t.nombre && r.columna === c) || (r.destino === t.nombre && r.referida === c))),
    })).filter((t) => t.filas.length > 0);

    const conLlaves = new Set(relaciones.map((r) => r.tabla));
    const lados = { izquierda: [] as typeof participan, derecha: [] as typeof participan };
    const peso = (lado: typeof participan) => lado.reduce((suma, t) => suma + alto(t.filas), 0);
    participan.filter((t) => conLlaves.has(t.nombre)).sort((a, b) => b.filas.length - a.filas.length)
        .forEach((t) => (peso(lados.izquierda) <= peso(lados.derecha) ? lados.izquierda : lados.derecha).push(t));
    const referidas = participan.filter((t) => !conLlaves.has(t.nombre));

    const altoTotal = 2 + Math.max(...[lados.izquierda, lados.derecha, referidas]
        .map((grupo) => peso(grupo) + SEPARACION * Math.max(grupo.length - 1, 0)));
    const laterales = [...apilar(lados.izquierda, COLUMNAS_X.izquierda, altoTotal), ...apilar(lados.derecha, COLUMNAS_X.derecha, altoTotal)];
    const alturaMedia = (nombre: string) => {
        const alturas = relaciones.filter((r) => r.destino === nombre)
            .map((r) => yDeFila(laterales.find((c) => c.nombre === r.tabla)!, r.columna));
        return alturas.reduce((suma, y) => suma + y, 0) / alturas.length;
    };
    referidas.sort((a, b) => alturaMedia(a.nombre) - alturaMedia(b.nombre));

    return { relaciones, laterales, cajas: [...laterales, ...apilar(referidas, COLUMNAS_X.centro, altoTotal)], altoTotal };
}

function Linea({ relacion, cajas, color }: { relacion: Relacion; cajas: Caja[]; color: string }) {
    const origen = cajas.find((c) => c.nombre === relacion.tabla)!;
    const destino = cajas.find((c) => c.nombre === relacion.destino)!;
    const haciaDerecha = origen.x < destino.x || (origen.x === destino.x && origen.x === COLUMNAS_X.izquierda);
    const sentido = haciaDerecha ? 1 : -1;
    const llegaPorIzquierda = origen.x === destino.x ? !haciaDerecha : haciaDerecha;
    const [x1, y1] = [origen.x + (haciaDerecha ? ANCHO_CAJA : 0), yDeFila(origen, relacion.columna)];
    const [x2, y2] = [destino.x + (llegaPorIzquierda ? 0 : ANCHO_CAJA), yDeFila(destino, relacion.referida)];
    const punta = llegaPorIzquierda ? -8 : 8;
    const curva = 70;
    return (
        <g data-testid={`mer-relacion-${relacion.tabla}.${relacion.columna}`} className={color}>
            <title>{`${relacion.tabla}.${relacion.columna} → ${relacion.destino}.${relacion.referida}`}</title>
            <path d={`M${x1},${y1} C${x1 + sentido * curva},${y1} ${x2 + Math.sign(punta) * curva},${y2} ${x2 + punta},${y2}`}
                fill="none" stroke="currentColor" strokeWidth={1.75} />
            <path d={`M${x2},${y2} l${punta},-4.5 v9 z`} fill="currentColor" />
        </g>
    );
}

export function Diagrama({ tablas }: { tablas: Tabla[] }) {
    const { relaciones, laterales, cajas, altoTotal } = distribuir(tablas);
    const sueltas = tablas.filter((t) => !cajas.some((c) => c.nombre === t.nombre)).map((t) => t.nombre);
    const colorDe = (tabla: string) => COLORES[laterales.findIndex((c) => c.nombre === tabla) % COLORES.length];

    return (
        <section data-testid="mer-diagrama" className="space-y-3">
            <h2 className="text-lg font-bold text-primary">Relaciones</h2>
            {relaciones.length > 0 && (
                <>
                    <p className="text-xs text-gray">Cada flecha va de la llave foránea a la columna que referencia. Solo se dibujan las columnas que se relacionan.</p>
                    <div className="overflow-x-auto rounded-xl border border-gray-soft bg-white p-4 shadow-sm">
                        <svg viewBox={`0 0 ${ANCHO} ${altoTotal}`} role="img" className="w-full min-w-[56rem]"
                            aria-label={`Diagrama con ${relaciones.length} relaciones entre ${cajas.length} tablas; el detalle está en las tarjetas`}>
                            {relaciones.map((r) => <Linea key={`${r.tabla}.${r.columna}`} relacion={r} cajas={cajas} color={colorDe(r.tabla)} />)}
                            {cajas.map((c) => (
                                <g key={c.nombre} className={colorDe(c.nombre) ?? 'text-gray'}>
                                    <rect x={c.x} y={c.y} width={ANCHO_CAJA} height={alto(c.filas)} rx={8} className="fill-white" stroke="currentColor" />
                                    <text x={c.x + 12} y={c.y + 20} fontSize={13} fontWeight={700} fill="currentColor">{c.nombre}</text>
                                    <line x1={c.x} x2={c.x + ANCHO_CAJA} y1={c.y + ENCABEZADO} y2={c.y + ENCABEZADO} className="stroke-gray-soft" />
                                    {c.filas.map((f) => (
                                        <text key={f} x={c.x + 12} y={yDeFila(c, f) + 4} fontSize={12} className="fill-gray-fore font-mono">{f}</text>
                                    ))}
                                </g>
                            ))}
                        </svg>
                    </div>
                </>
            )}
            {sueltas.length > 0 && <p data-testid="mer-sin-relaciones" className="text-xs text-gray">Sin relaciones: {sueltas.join(', ')}.</p>}
        </section>
    );
}
