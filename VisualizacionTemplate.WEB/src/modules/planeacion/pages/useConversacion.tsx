import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { planeacionService } from '../services/PlaneacionService';
import type { Navegacion } from '../types/planeacion.types';
import { useAsistente } from './useAsistente';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { pierdeCambios, usePlanes, type Seleccion } from './usePlanes';
import { useVoz } from './useVoz';

const VIABILIDAD = '/viabilidad';
const ESPERA_DEL_PLAN = 15_000;
const SIN_HACER = 'No pude hacer el resto de la petición.';
const CONFIRME = 'Tiene cambios sin guardar: confirme en la pantalla si los descarta.';

interface PlanEsperado {
    ruta: string;
    seleccion: Seleccion;
    resolver: (cargo: boolean) => void;
}

export function useConversacion() {
    const { enviar, pensando, contexto, pantalla: visible } = useAsistente();
    const planes = usePlanes();
    const { confirmar, aviso } = useConfirmarSinGuardar(planes.cambios, planes.descartar);
    const { pathname, search } = useLocation();
    const navigate = useNavigate();
    const [oido, setOido] = useState('');
    const [respuesta, setRespuesta] = useState('');
    const [destino, setDestino] = useState<{ ruta: string } | null>(null);
    const [cargando, setCargando] = useState(false);
    const esperado = useRef<PlanEsperado | null>(null);
    const actual = useRef({ planes, confirmar, contexto, pathname, search });
    useEffect(() => {
        actual.current = { planes, confirmar, contexto, pathname, search };
        const plan = esperado.current;
        if (plan && plan.ruta === visible.ruta && plan.seleccion === visible.cargada) plan.resolver(true);
    });

    const cargarPlan = (ruta: string, seleccion: Seleccion) => new Promise<boolean>((listo) => {
        esperado.current?.resolver(false);
        const resolver = (cargo: boolean) => {
            clearTimeout(limite);
            esperado.current = null;
            setCargando(false);
            listo(cargo);
        };
        const limite = setTimeout(() => resolver(false), ESPERA_DEL_PLAN);
        esperado.current = { ruta, seleccion, resolver };
        setCargando(true);
    });

    // En un efecto: el aviso al salir debe ver ya descartados los cambios que el Planner aceptó perder.
    useEffect(() => {
        if (destino) navigate(destino.ruta);
    }, [destino, navigate]);

    const navegar = async ({ pantalla, filtros, forecast, dashboard, entidad }: Navegacion, alCargar?: (cargo: boolean) => Promise<string>) => {
        const { ano, escenario, ...producto } = filtros;
        const inicial = (alCargar || Object.keys(producto).length) && !actual.current.planes.seleccion ? (await planeacionService.contextos()).inicial : null;
        const { planes: p, confirmar: preguntar, contexto: plan, pathname: ruta, search: consulta } = actual.current;
        const previa = p.seleccion ?? inicial;
        const nueva: Seleccion | null = previa && { ...previa, ...producto };
        const cambiaFiltro = (previa !== null && (Object.keys(producto) as (keyof Seleccion)[]).some((c) => previa[c] !== producto[c]))
            || (escenario !== undefined && escenario !== p.escenario) || (ano !== undefined && p.ano !== null && ano !== p.ano);
        let resto: Promise<string> | undefined;
        const aplicar = () => {
            if (nueva) p.setSeleccion(nueva);
            if (escenario) p.setEscenario(escenario);
            if (ano) p.setAno(ano);
            if (forecast === true) p.setForecast('visible');
            if (forecast === false) p.setForecast((f) => (f === 'visible' ? 'saliendo' : f));
            if (dashboard) {
                p.enfocar(dashboard === 'cuadricula' ? 'planeacion-cuadricula' : 'planeacion-dashboards');
                p.setDashboard((d) => ({ vista: dashboard === 'cuadricula' ? d.vista : dashboard, entidad: entidad ?? d.entidad }));
            }
            if (pantalla && pantalla !== ruta + consulta) setDestino({ ruta: pantalla });
            if (alCargar && nueva) resto = cargarPlan(pantalla ?? ruta, nueva).then(alCargar);
        };
        // La evaluación es del plan que se ve: sus filtros no lo cambian y descartarlo la dejaría sin lo que se va a evaluar.
        const mismoPlan = !!plan && !!pantalla?.startsWith(VIABILIDAD)
            && (['pais', 'linea', 'tipo_venta'] as const).every((c) => producto[c] === plan[c]);
        if (cambiaFiltro && !mismoPlan) preguntar(aplicar); else aplicar();
        const espera = !mismoPlan && p.cambios > 0 && (cambiaFiltro || (pantalla !== null && pierdeCambios(ruta, pantalla)));
        return { espera, resto };
    };

    const voz = useVoz((texto) => { setOido(texto); setRespuesta(''); }, async (mensaje) => {
        const { pathname: pantalla, planes: { seleccion } } = actual.current;
        const r = await enviar(mensaje, { pantalla, seleccion });
        if (!r) return null;
        setRespuesta(r.texto);
        if (!r.navegacion) return r.texto;
        const encargos = r.pendiente?.length ? r.pendiente : null;
        const { espera, resto } = await navegar(r.navegacion, encargos ? async (cargo) => {
            const hecho = cargo ? await enviar(mensaje, undefined, encargos) : null;
            if (hecho?.navegacion) await navegar(hecho.navegacion);
            const completa = `${r.texto} ${hecho?.texto ?? SIN_HACER}`;
            setRespuesta(completa);
            return completa;
        } : undefined);
        if (!espera) return resto ?? r.texto;
        const texto = `${r.texto} ${CONFIRME}`;
        setRespuesta(texto);
        return texto;
    });
    const conversar = () => {
        setOido('');
        setRespuesta('');
        voz.conversar();
    };

    return { ...voz, navegar, conversar, pensando: pensando || cargando, oido, respuesta, aviso };
}
