import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { planeacionService } from '../services/PlaneacionService';
import type { Navegacion } from '../types/planeacion.types';
import { useAsistente } from './useAsistente';
import { useConfirmarSinGuardar } from './useConfirmarSinGuardar';
import { pierdeCambios, usePlanes, type Seleccion } from './usePlanes';
import { useVoz } from './useVoz';

const CONFIRME = 'Tiene cambios sin guardar: confirme en la pantalla si los descarta.';

export function useConversacion() {
    const { enviar, pensando } = useAsistente();
    const planes = usePlanes();
    const { confirmar, aviso } = useConfirmarSinGuardar(planes.cambios, planes.descartar);
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const [oido, setOido] = useState('');
    const [respuesta, setRespuesta] = useState('');
    const [destino, setDestino] = useState<{ ruta: string } | null>(null);
    const actual = useRef({ planes, confirmar, pathname });
    useEffect(() => {
        actual.current = { planes, confirmar, pathname };
    });

    // En un efecto: el aviso al salir debe ver ya descartados los cambios que el Planner aceptó perder.
    useEffect(() => {
        if (destino) navigate(destino.ruta);
    }, [destino, navigate]);

    const navegar = async ({ pantalla, filtros, forecast, dashboard, entidad }: Navegacion): Promise<boolean> => {
        const { ano, escenario, ...producto } = filtros;
        const inicial = Object.keys(producto).length && !actual.current.planes.seleccion ? (await planeacionService.contextos()).inicial : null;
        const { planes: p, confirmar: preguntar, pathname: ruta } = actual.current;
        const previa = p.seleccion ?? inicial;
        const nueva: Seleccion | null = previa && { ...previa, ...producto };
        const cambiaFiltro = (previa !== null && (Object.keys(producto) as (keyof Seleccion)[]).some((c) => previa[c] !== producto[c]))
            || (escenario !== undefined && escenario !== p.escenario) || (ano !== undefined && p.ano !== null && ano !== p.ano);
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
            if (pantalla && pantalla !== ruta) setDestino({ ruta: pantalla });
        };
        if (cambiaFiltro) preguntar(aplicar); else aplicar();
        return p.cambios > 0 && (cambiaFiltro || (pantalla !== null && pierdeCambios(ruta, pantalla)));
    };

    const voz = useVoz((texto) => { setOido(texto); setRespuesta(''); }, async (mensaje) => {
        const { pathname: pantalla, planes: { seleccion } } = actual.current;
        const r = await enviar(mensaje, { pantalla, seleccion });
        if (!r) return null;
        const espera = r.navegacion ? await navegar(r.navegacion) : false;
        const texto = espera ? `${r.texto} ${CONFIRME}` : r.texto;
        setRespuesta(texto);
        return texto;
    });
    const conversar = () => {
        setOido('');
        setRespuesta('');
        voz.conversar();
    };

    return { ...voz, conversar, pensando, oido, respuesta, aviso };
}
