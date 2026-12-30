import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { animado } from '../services/grafica';
import { encabezadoDeLectura, moneda } from '../services/soMovil';
import { encuadre, unir, VARIABLE, type Caja, type Trayecto } from '../services/viabilidad';
import type { Filtros, SoMovil } from '../types/planeacion.types';
import { TablaSoMovil } from './TablaSoMovil';

const DURACION = 3000;
const VUELO = 700;
const ALTO_ROTULO = 50;

interface RecorridoSoMovilProps {
    trayecto: Trayecto;
    informe: SoMovil;
    filtros: Filtros;
    /** Contiene las cifras (`data-destino`) a las que llegan las de SOMóvil. */
    seccion: RefObject<HTMLElement | null>;
    onTerminar: () => void;
}

const visible = ({ top, bottom }: DOMRect) => bottom > 0 && top < window.innerHeight;

export function RecorridoSoMovil({ trayecto, informe, filtros, seccion, onTerminar }: RecorridoSoMovilProps) {
    const escenario = useRef<HTMLDivElement>(null);
    const lienzo = useRef<HTMLDivElement>(null);
    const marcas = useRef<HTMLDivElement>(null);
    const rotuloPlan = useRef<HTMLSpanElement>(null);
    const vuelo = useRef<HTMLDivElement>(null);
    const columnas = (trayecto.variable === 'mercado' ? informe.columnas : informe.evacuacion).map((c) => ({ ...c, editable: false }));
    const nombre = VARIABLE[trayecto.variable];

    useEffect(() => {
        const alPulsar = (e: KeyboardEvent) => { if (e.key === 'Escape') onTerminar(); };
        window.addEventListener('keydown', alPulsar);
        return () => window.removeEventListener('keydown', alPulsar);
    }, [onTerminar]);

    useEffect(() => {
        if (typeof IntersectionObserver === 'undefined') return;
        const observador = new IntersectionObserver(([entrada]) => { if (entrada.intersectionRatio < 0.5 && entrada.boundingClientRect.top < 0) onTerminar(); }, { threshold: 0.5 });
        observador.observe(escenario.current!);
        return () => observador.disconnect();
    }, [onTerminar]);

    useLayoutEffect(() => {
        const [marco, tabla, vuelos] = [escenario.current!, lienzo.current!, vuelo.current!];
        const [marcaHistoria, marcaPlan] = [...marcas.current!.children] as HTMLElement[];
        tabla.style.transform = 'none';
        const origen = tabla.getBoundingClientRect();
        const celdaDe = (celda: string) => tabla.querySelector<HTMLElement>(`[data-celda="${celda}"]`);
        const cajaDe = (celdas: Trayecto['plan']): Caja | null => {
            const cajas = celdas.flatMap(([celda]) => celdaDe(celda)?.getBoundingClientRect() ?? []);
            return cajas.length ? unir(cajas.map((c) => ({ x: c.x - origen.x, y: c.y - origen.y, ancho: c.width, alto: c.height }))) : null;
        };
        const [historia, plan] = [cajaDe(trayecto.historia), cajaDe(trayecto.plan)];
        if (!historia || !plan) {
            onTerminar();
            return;
        }
        for (const [marca, caja] of [[marcaHistoria, historia], [marcaPlan, plan]] as const) {
            Object.assign(marca.style, { left: `${caja.x}px`, top: `${caja.y}px`, width: `${caja.ancho}px`, height: `${caja.alto}px` });
        }
        const { clientWidth: ancho, clientHeight: alto } = marco;
        const ver = (caja: Caja) => encuadre(caja, ancho, alto - ALTO_ROTULO);
        const ambos = ver(unir([historia, plan]));
        tabla.style.transform = ambos;
        if (!animado()) return;

        const todo = ver({ x: 0, y: 0, ancho: origen.width, alto: origen.height });
        const animaciones: Animation[] = [];
        const animar = (el: Element, cuadros: Keyframe[], opciones: KeyframeAnimationOptions) => {
            const animacion = el.animate(cuadros, { fill: 'both', easing: 'ease-in-out', ...opciones });
            animaciones.push(animacion);
            return animacion;
        };
        const aparecer = (el: Element, delay: number) => animar(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay });
        animar(marco, [{ opacity: 0 }, { opacity: 1 }], { duration: 250 });
        aparecer(marcaHistoria, DURACION * 0.32);
        aparecer(marcaPlan, DURACION * 0.7);
        aparecer(rotuloPlan.current!, DURACION * 0.7);
        const camara = animar(tabla, [
            { transform: todo, offset: 0, easing: 'ease-in-out' },
            { transform: todo, offset: 0.12, easing: 'ease-in-out' },
            { transform: ver(historia), offset: 0.34, easing: 'ease-in-out' },
            { transform: ver(historia), offset: 0.52, easing: 'ease-in-out' },
            { transform: ver(plan), offset: 0.72, easing: 'ease-in-out' },
            { transform: ver(plan), offset: 0.86, easing: 'ease-in-out' },
            { transform: ambos, offset: 1 },
        ], { duration: DURACION, easing: 'linear' });

        camara.onfinish = () => {
            for (const [celda, destino] of [...trayecto.historia, ...trayecto.plan]) {
                const desde = celdaDe(celda);
                const hasta = destino && seccion.current?.querySelector(`[data-destino="${destino}"]`)?.getBoundingClientRect();
                if (!desde?.textContent || !hasta || !visible(hasta)) continue;
                const inicio = desde.getBoundingClientRect();
                const cifra = document.createElement('span');
                cifra.textContent = desde.textContent;
                cifra.className = 'fixed z-20 origin-top-left text-sm font-semibold text-primary-fore';
                Object.assign(cifra.style, { left: `${inicio.x}px`, top: `${inicio.y}px` });
                vuelos.append(cifra);
                animar(cifra, [
                    { transform: `scale(${inicio.height / desde.offsetHeight})`, opacity: 1 },
                    { transform: `translate(${hasta.x - inicio.x}px, ${hasta.y - inicio.y}px)`, opacity: 1, offset: 0.85 },
                    { transform: `translate(${hasta.x - inicio.x}px, ${hasta.y - inicio.y}px)`, opacity: 0 },
                ], { duration: VUELO });
            }
            animar(marco, [{ opacity: 1 }, { opacity: 0 }], { duration: VUELO }).onfinish = onTerminar;
        };
        return () => {
            animaciones.forEach((a) => a.cancel());
            vuelos.replaceChildren();
        };
    }, [trayecto, seccion, onTerminar]);

    return (
        <>
            <div ref={escenario} data-testid="viabilidad-recorrido" onClick={onTerminar}
                className="absolute inset-x-0 top-0 z-10 h-[420px] cursor-pointer overflow-hidden rounded-lg border border-lite bg-white shadow-lg">
                <div ref={lienzo} inert className="absolute top-0 left-0 w-max origin-top-left">
                    <TablaSoMovil variable={trayecto.variable} columnas={columnas} revision={informe.revision_visible} mesCorte={informe.mes_corte}
                        encabezado={encabezadoDeLectura(`${nombre.toUpperCase()} POSICIÓN UN ${moneda(filtros.pais)}`, filtros)} edicion={{}} />
                    <div ref={marcas}>
                        <div className="absolute rounded bg-primary/10 ring-2 ring-primary" />
                        <div className="absolute rounded bg-success/10 ring-2 ring-success" />
                    </div>
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-white/95 px-4 py-2 text-sm text-gray-fore">
                    <p data-testid="viabilidad-recorrido-rotulo">
                        SOMóvil › {nombre} › <b className="text-primary">{trayecto.rotulo}</b>
                        <span ref={rotuloPlan}> y su plan en <b className="text-success-fore">Nueva Proyección {informe.ano + 1}</b></span>
                    </p>
                    <button type="button" data-testid="viabilidad-recorrido-saltar" onClick={(e) => { e.stopPropagation(); onTerminar(); }}
                        className="rounded-md border border-lite px-3 py-1 hover:bg-gray-pale">Saltar</button>
                </div>
            </div>
            <div ref={vuelo} aria-hidden="true" className="pointer-events-none" />
        </>
    );
}
