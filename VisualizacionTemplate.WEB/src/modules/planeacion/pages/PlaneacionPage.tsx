import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { Select } from '../../../components/Common/Input';
import type { Bloque } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { Cuadricula } from './Cuadricula';
import { Dashboards } from './Dashboards';
import { MarcasFoco } from './MarcasFoco';
import { usePlanes, type Seleccion } from './usePlanes';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { useAsistente } from './useAsistente';
import { usePlaneacion } from './usePlaneacion';

const opciones = (valores: (string | number)[]) => valores.map((v) => ({ value: v, label: String(v) }));
const conTodos = (todos: string, valores: string[]) => [{ value: '', label: todos }, ...opciones(valores)];

function filtrarBloque(bloque: Bloque, { mercado, marca }: Seleccion): Bloque {
    const marcas = Object.fromEntries(Object.entries(bloque.marcas)
        .filter(([, m]) => (!mercado || m.mercado === mercado) && (!marca || m.marca === marca)));
    const visible = { linea: () => true, mercado: (e: string) => !mercado || e === mercado, marca: (e: string) => e in marcas };
    return { ...bloque, marcas, filas: bloque.filas.filter((f) => visible[f.tipo](f.entidad)) };
}

export default function PlaneacionPage() {
    const plan = usePlaneacion();
    const [focoAbierto, setFocoAbierto] = useState(false);
    const { fijados, quitar } = useAsistente();
    const { contextos, contexto, seleccion, bloque } = plan;
    const bloqueVisible = useMemo(() => bloque && seleccion && filtrarBloque(bloque, seleccion), [bloque, seleccion]);
    const { confirmar, aviso } = useConfirmarSinGuardar(plan.cambios, plan.deshacer);
    const { tomarEnfoque } = usePlanes();
    useEffect(() => {
        const seccion = !plan.cargando && contexto && bloque && tomarEnfoque();
        if (seccion) document.querySelector(`[data-testid="${seccion}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    const cambiar = (campo: keyof Seleccion) => (e: ChangeEvent<HTMLSelectElement>) => {
        const { value } = e.target;
        confirmar(() => plan.cambiarFiltro(campo, value));
    };
    const mercados = contextos?.mercados.filter((m) => m.pais === seleccion?.pais && (!seleccion.linea || m.linea === seleccion.linea)) ?? [];
    const marcas = [...new Set(mercados.filter((m) => m.nombre === seleccion?.mercado).flatMap((m) => m.marcas))];

    const verEnCuadricula = (marca?: string) => {
        const destino = marca ? `marca-${marca.replace(/\s+/g, '-').toLowerCase()}` : 'planeacion-cuadricula';
        document.querySelector(`[data-testid="${destino}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="space-y-4 p-4">
            <section data-testid="planeacion-contexto" data-estado={contextos ? 'listo' : 'cargando'}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-soft bg-white p-3 shadow-sm">
                {contextos && seleccion && (
                    <>
                        <Select label="País" data-testid="contexto-pais" value={seleccion.pais} options={opciones(contextos.paises)}
                            onChange={cambiar('pais')} />
                        <Select label="Línea" data-testid="contexto-linea" value={seleccion.linea ?? ''} options={conTodos('(Todas)', contextos.lineas)}
                            onChange={cambiar('linea')} />
                        <Select label="Mercado" aria-label="Mercado" data-testid="contexto-mercado" value={seleccion.mercado ?? ''}
                            options={conTodos('(Todos)', [...new Set(mercados.map((m) => m.nombre))])} onChange={cambiar('mercado')} />
                        <Select label="Marca" aria-label="Marca" data-testid="contexto-marca" value={seleccion.marca ?? ''}
                            options={conTodos('(Todas)', marcas)} onChange={cambiar('marca')} />
                        <Select label="Tipo venta" data-testid="contexto-tipo-venta" value={seleccion.tipo_venta} options={opciones(contextos.tipos_venta)}
                            onChange={cambiar('tipo_venta')} />
                        <Select label="Año" data-testid="contexto-ano" value={plan.ano ?? ''} options={opciones(contextos.anos)}
                            onChange={(e) => { const ano = Number(e.target.value); confirmar(() => plan.cambiarAno(ano)); }} />
                    </>
                )}
                <span data-testid="planeacion-cambios" className="ml-auto text-sm text-gray">
                    {plan.operaciones.length} cambio(s) en este plan · datos sintéticos
                </span>
            </section>

            {plan.error && (
                <div role="alert" data-testid="planeacion-error" className="flex items-start justify-between gap-3 rounded-lg bg-error-soft px-4 py-2 text-sm text-error-fore">
                    <span>{plan.error}</span>
                    <button type="button" data-testid="planeacion-error-cerrar" onClick={() => plan.setError(null)} className="underline">Cerrar</button>
                </div>
            )}

            {contextos && seleccion && !contexto && (
                <p data-testid="planeacion-sin-linea" className="p-4 text-sm text-gray">
                    {seleccion.mercado ? `${seleccion.mercado} está en varias líneas: elija la línea para ver su plan.` : 'Elija una línea o un mercado para ver su plan.'}
                </p>
            )}

            {bloque && bloqueVisible && contexto && (
                <>
                    <Cuadricula bloque={bloqueVisible} cargando={plan.cargando} pendientes={plan.pendientes}
                        onAplicar={(ops) => void plan.aplicar(ops)} onMarcasFoco={() => setFocoAbierto(true)}
                        guardado={<BotonesGuardado prefijo="planeacion" cambios={plan.cambios} guardando={plan.guardando}
                            puedeDeshacer={plan.cambios > 0} onGuardar={() => void plan.guardar()} onDeshacer={plan.deshacer} />} />
                    <Dashboards contexto={contexto} operaciones={plan.operaciones}
                        bloque={Object.keys(bloqueVisible.marcas).length ? bloqueVisible : bloque} fijados={fijados}
                        onQuitar={quitar} onVerEnCuadricula={verEnCuadricula} />
                    <MarcasFoco abierto={focoAbierto} marcas={bloque.marcas} onCerrar={() => setFocoAbierto(false)}
                        onAplicar={(op) => void plan.aplicar([op])} />
                </>
            )}
            {aviso}
        </div>
    );
}
