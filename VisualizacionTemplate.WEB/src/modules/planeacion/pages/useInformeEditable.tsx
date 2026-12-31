import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import { ESCENARIOS, type Contextos, type Entidad, type Escenario, type Filtros, type FijarCeldas, type Operacion, type PlanDeContexto } from '../types/planeacion.types';
import { Lista } from './Lista';
import type { VariableSoMovil } from './TablaSoMovil';
import { usePublicarContexto } from './useAsistente';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { alElegir, claveDePlan, errorPorMesCerrado, sinGuardar, usePlanes, type Planes, type Seleccion } from './usePlanes';

interface Informe {
    ano: number;
    mes_corte: number;
    linea_del_mercado: string | null;
    mercados: string[];
    marcas: string[];
}

// En el motor manda la última digitada de las dos: fijar una libera la otra en ese mes.
const LIBERA_A: Partial<Record<VariableSoMovil, VariableSoMovil>> = { evacuacion: 'participacion', participacion: 'evacuacion' };

function mesesDe(operaciones: Operacion[], variable: VariableSoMovil, de: Entidad | null, conLiberados: boolean): Set<number> {
    const meses = new Set<number>();
    const suyas = operaciones.filter((op): op is FijarCeldas => op.tipo === 'fijar_celdas'
        && op.entidad === de?.entidad && (op.mercado ?? null) === (de.mercado ?? null));
    for (const op of suyas) {
        for (const [mes, valor] of Object.entries(op.valores)) {
            if (op.variable === variable) {
                if (valor !== null || conLiberados) meses.add(Number(mes)); else meses.delete(Number(mes));
            } else if (op.variable === LIBERA_A[variable] && valor !== null) meses.delete(Number(mes));
        }
    }
    return meses;
}

export function useInformeEditable<T extends Informe>(
    pedir: (solicitud: Filtros & { planes: PlanDeContexto[] }) => Promise<T>, ruta: string, prefijo: string, variablesDeMarca: string,
) {
    const { planes, setPlanes, guardados, cambios, guardando, guardar, descartar, descartes, escenario, setEscenario, seleccion, setSeleccion } = usePlanes();
    const { confirmar, aviso } = useConfirmarSinGuardar(cambios, descartar);
    const [contextos, setContextos] = useState<Contextos | null>(null);
    const filtros = useMemo<Filtros | null>(() => seleccion && { ...seleccion, escenario }, [seleccion, escenario]);
    const [informe, setInforme] = useState<T | null>(null);
    const [consultado, setConsultado] = useState<Filtros | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const ultimaSolicitud = useRef(0);
    const planesActuales = useRef(planes);
    planesActuales.current = planes;
    const filtrosActuales = useRef(filtros);
    filtrosActuales.current = filtros;
    const consultados = useRef(new WeakSet<Planes>());
    const cola = useRef(Promise.resolve());
    const enCola = useRef(0);
    const errorEnCola = useRef<string | null>(null);

    const consultar = useCallback(async (f: Filtros, p: Planes) => {
        const id = ++ultimaSolicitud.current;
        consultados.current.add(p);
        setCargando(true);
        try {
            const nuevo = await pedir({ ...f, planes: Object.values(p) });
            if (id !== ultimaSolicitud.current) return null;
            setInforme(nuevo);
            setConsultado(f);
            setError(enCola.current ? errorEnCola.current : null);
            return nuevo;
        } catch (e) {
            if (id === ultimaSolicitud.current) {
                errorEnCola.current = (e as Error).message;
                setError(errorEnCola.current);
            }
            return null;
        } finally {
            if (id === ultimaSolicitud.current) setCargando(false);
        }
    }, [pedir]);

    useEffect(() => {
        planeacionService.contextos()
            .then((c) => {
                setContextos(c);
                setSeleccion((previa) => previa ?? c.inicial);
            })
            .catch((e: Error) => { setError(e.message); setCargando(false); });
    }, [setSeleccion]);

    useEffect(() => {
        if (filtros) void consultar(filtros, planesActuales.current);
    }, [filtros, consultar]);

    useEffect(() => {
        if (filtros && !consultados.current.has(planes)) void consultar(filtros, planes);
    }, [planes, filtros, consultar]);

    const contextoDe = (ano: number) => (filtros && informe?.linea_del_mercado
        ? { pais: filtros.pais, linea: informe.linea_del_mercado, tipo_venta: filtros.tipo_venta, ano }
        : null);
    const anoPlan = informe ? informe.ano + 1 : 0;
    const contextoPlan = contextoDe(anoPlan);
    const planDe = (ano: number) => {
        const contexto = contextoDe(ano);
        const clave = contexto && claveDePlan(contexto);
        return { operaciones: (clave && planes[clave]?.operaciones) || [], guardado: clave ? guardados[clave] : undefined };
    };
    usePublicarContexto(contextoPlan, {
        mercado: filtros?.mercado ?? null, escenario: filtros?.escenario ?? null, ruta, cargada: consultado === filtros ? seleccion : null,
    });
    const entidadDe = (variable: VariableSoMovil): Entidad | null => {
        if (!filtros?.mercado) return null;
        if (variable === 'mercado') return { entidad: filtros.mercado };
        return filtros.marca ? { mercado: filtros.mercado, entidad: filtros.marca } : null;
    };
    const fijadosDe = (variable: VariableSoMovil, ano = anoPlan) => mesesDe(planDe(ano).operaciones, variable, entidadDe(variable), false);
    const pendientesDe = (variable: VariableSoMovil, ano = anoPlan) => {
        const { operaciones, guardado } = planDe(ano);
        return mesesDe(sinGuardar(operaciones, guardado), variable, entidadDe(variable), true);
    };

    const editar = (variable: VariableSoMovil, mes: number, valor: number | null, ano = anoPlan) => {
        const entidad = entidadDe(variable);
        const contexto = contextoDe(ano);
        if (!filtros || !entidad || !contexto) return;
        const descarte = descartes.current;
        const vigente = () => filtros === filtrosActuales.current && descarte === descartes.current;
        const aplicar = async () => {
            const previos = planesActuales.current;
            const clave = claveDePlan(contexto);
            const operaciones = previos[clave]?.operaciones ?? [];
            if (!vigente() || (valor === null && !mesesDe(operaciones, variable, entidad, false).has(mes))) return;
            const op: Operacion = { tipo: 'fijar_celdas', variable, ...entidad, valores: { [mes]: valor } };
            const nuevos = { ...previos, [clave]: { contexto, operaciones: [...operaciones, op] } };
            const nuevo = await consultar(filtros, nuevos);
            if (!nuevo || !vigente()) return;
            const cerrado = errorPorMesCerrado([op], ano, (m) => ano === nuevo.ano && m <= nuevo.mes_corte);
            if (cerrado) {
                errorEnCola.current = cerrado;
                setError(cerrado);
                return;
            }
            // La siguiente de la cola puede empezar antes de que React vuelva a dibujar.
            planesActuales.current = nuevos;
            setPlanes(nuevos);
        };
        if (enCola.current === 0) errorEnCola.current = null;
        enCola.current += 1;
        cola.current = cola.current.then(aplicar).finally(() => { enCola.current -= 1; });
    };

    const guardarPlanes = async () => {
        await cola.current;
        try {
            await guardar(planesActuales.current);
        } catch (e) {
            setError((e as Error).message);
        }
    };

    const cambiar = (campo: keyof Seleccion, valor: string) => confirmar(() => setSeleccion((f) => f && { ...f, ...alElegir(campo, valor) }));

    const estadoEdicion = () => {
        if (!filtros?.mercado || (!contextoPlan && consultado !== filtros)) return 'Filtre un mercado para planear.';
        if (!contextoPlan) return `${filtros.mercado} está en varias líneas: elija la línea para planear.`;
        const cuantos = (variable: VariableSoMovil) => fijadosDe(variable).size
            + [...fijadosDe(variable, informe!.ano)].filter((mes) => mes > informe!.mes_corte).length;
        const enMercado = `${cuantos('mercado')} mes(es) fijado(s) en ${filtros.mercado}`;
        return filtros.marca
            ? `${enMercado} y ${cuantos('evacuacion') + cuantos('participacion')} en ${filtros.marca}; borre una cifra para volver a la inicial.`
            : `${enMercado}; borre una cifra para volver a la inicial. Elija una marca para planear ${variablesDeMarca}.`;
    };

    const lista = (campo: string, etiqueta: string, valor: string | null, opciones: readonly string[], onCambiar: (v: string) => void, todos?: string) => (
        <Lista testId={`${prefijo}-${campo}`} etiqueta={etiqueta} valor={valor} opciones={opciones} todos={todos} onCambiar={onCambiar} />
    );
    const listas = contextos && filtros && informe ? {
        escenario: lista('escenario', 'Escenario', filtros.escenario, ESCENARIOS, (v) => confirmar(() => setEscenario(v as Escenario))),
        pais: lista('pais', 'País', filtros.pais, contextos.paises, (v) => cambiar('pais', v)),
        linea: lista('linea', 'Línea', filtros.linea, contextos.lineas, (v) => cambiar('linea', v), '(Todas)'),
        mercado: lista('mercado', 'Mercado', filtros.mercado, informe.mercados, (v) => cambiar('mercado', v), '(Todos)'),
        marca: lista('marca', 'Marca', filtros.marca, informe.marcas, (v) => cambiar('marca', v), '(Todas)'),
        tipoVenta: lista('tipo-venta', 'Tipo venta', filtros.tipo_venta, contextos.tipos_venta, (v) => cambiar('tipo_venta', v)),
    } : null;

    return {
        listas, filtros, informe, cargando, error, setError, estadoEdicion: estadoEdicion(), editar, fijadosDe, pendientesDe,
        cambios, guardando, guardar: guardarPlanes, descartar, aviso,
    };
}
