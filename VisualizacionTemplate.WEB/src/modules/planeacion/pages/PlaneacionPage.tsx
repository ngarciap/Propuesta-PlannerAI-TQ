import { useState } from 'react';
import { Select } from '../../../components/Common/Input';
import type { Contexto } from '../types/planeacion.types';
import { BotonesGuardado } from './BotonesGuardado';
import { Cuadricula } from './Cuadricula';
import { Dashboards } from './Dashboards';
import { MarcasFoco } from './MarcasFoco';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { useAsistente } from './useAsistente';
import { usePlaneacion } from './usePlaneacion';

const opciones = (valores: (string | number)[]) => valores.map((v) => ({ value: v, label: String(v) }));

export default function PlaneacionPage() {
    const plan = usePlaneacion();
    const [focoAbierto, setFocoAbierto] = useState(false);
    const { fijados, quitar } = useAsistente();
    const { contextos, contexto, bloque } = plan;
    const { confirmar, aviso } = useConfirmarSinGuardar(plan.cambios, plan.deshacer);
    const cambiarContexto = (cambios: Partial<Contexto>) => contexto && confirmar(() => plan.cambiarContexto({ ...contexto, ...cambios }));

    const verEnCuadricula = (marca?: string) => {
        const destino = marca ? `marca-${marca.replace(/\s+/g, '-').toLowerCase()}` : 'planeacion-cuadricula';
        document.querySelector(`[data-testid="${destino}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <div className="space-y-4 p-4">
            <section data-testid="planeacion-contexto" data-estado={contextos ? 'listo' : 'cargando'}
                className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-soft bg-white p-3 shadow-sm">
                {contextos && contexto && (
                    <>
                        <Select label="País" data-testid="contexto-pais" value={contexto.pais} options={opciones(contextos.paises)}
                            onChange={(e) => cambiarContexto({ pais: e.target.value })} />
                        <Select label="Línea" data-testid="contexto-linea" value={contexto.linea} options={opciones(contextos.lineas)}
                            onChange={(e) => cambiarContexto({ linea: e.target.value })} />
                        <Select label="Tipo venta" data-testid="contexto-tipo-venta" value={contexto.tipo_venta} options={opciones(contextos.tipos_venta)}
                            onChange={(e) => cambiarContexto({ tipo_venta: e.target.value })} />
                        <Select label="Año" data-testid="contexto-ano" value={contexto.ano} options={opciones(contextos.anos)}
                            onChange={(e) => cambiarContexto({ ano: Number(e.target.value) })} />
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

            {bloque && contexto && (
                <>
                    <Cuadricula bloque={bloque} cargando={plan.cargando} pendientes={plan.pendientes}
                        onAplicar={(ops) => void plan.aplicar(ops)} onMarcasFoco={() => setFocoAbierto(true)}
                        guardado={<BotonesGuardado prefijo="planeacion" cambios={plan.cambios} guardando={plan.guardando}
                            puedeDeshacer={plan.cambios > 0} onGuardar={() => void plan.guardar()} onDeshacer={plan.deshacer} />} />
                    <Dashboards contexto={contexto} operaciones={plan.operaciones} bloque={bloque} fijados={fijados}
                        onQuitar={quitar} onVerEnCuadricula={verEnCuadricula} />
                    <MarcasFoco abierto={focoAbierto} marcas={Object.keys(bloque.marcas)} onCerrar={() => setFocoAbierto(false)}
                        onAplicar={(op) => void plan.aplicar([op])} />
                </>
            )}
            {aviso}
        </div>
    );
}
