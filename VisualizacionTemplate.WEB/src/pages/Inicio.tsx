import { useCallback, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { puedeVer, ROLES } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import './Inicio.css';
import { fotogramas, INFORMES, PLANEAR, type Bucle, type Secuencia } from './muneco';

const VELOCIDAD_REGRESO = 1.8;

const parte = (svg: SVGSVGElement, nombre: string) => svg.querySelector(`[data-parte="${nombre}"]`)!;

const iniciarBucle = (svg: SVGSVGElement, b: Bucle, delay = 0) =>
    parte(svg, b.parte).animate(b.fotogramas, {
        duration: b.duracion, delay, iterations: Infinity, direction: b.alternar ? 'alternate' : 'normal', easing: 'ease-in-out',
    });

const sinMovimiento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useMuneco(secuencia: Secuencia) {
    const svg = useRef<SVGSVGElement>(null);
    const principales = useRef<Animation[]>([]);
    const finales = useRef<Animation[]>([]);

    useEffect(() => {
        const raiz = svg.current!;
        principales.current = Object.entries(fotogramas(secuencia.poses)).map(([nombre, kf]) => {
            const animacion = parte(raiz, nombre).animate(kf, { duration: secuencia.duracion, fill: 'both' });
            animacion.pause();
            return animacion;
        });
        const siempre = sinMovimiento() ? [] : secuencia.siempre.map(b => iniciarBucle(raiz, b));
        return () => [...principales.current, ...finales.current, ...siempre].forEach(a => a.cancel());
    }, [secuencia]);

    const mover = useCallback((adelante: boolean) => {
        finales.current.forEach(a => a.cancel());
        finales.current = [];
        const duracion = secuencia.duracion;
        if (sinMovimiento()) {
            principales.current.forEach(a => { a.pause(); a.currentTime = adelante ? duracion : 0; });
            return;
        }
        let transcurrido = 0;
        for (const a of principales.current) {
            transcurrido = Number(a.currentTime ?? 0);
            // play() con la animación ya en su extremo la reiniciaría desde el otro.
            if (adelante ? transcurrido >= duracion : transcurrido <= 0) continue;
            a.updatePlaybackRate(adelante ? 1 : -VELOCIDAD_REGRESO);
            a.play();
        }
        if (adelante) finales.current = secuencia.alFinal.map(b => iniciarBucle(svg.current!, b, Math.max(0, duracion - transcurrido)));
    }, [secuencia]);

    return { svg, entrar: () => mover(true), salir: () => mover(false) };
}

function Muneco({ tipo, svg }: { tipo: 'planear' | 'informes'; svg: React.RefObject<SVGSVGElement | null> }) {
    return (
        <svg ref={svg} className="muneco" viewBox="0 0 160 100" aria-hidden="true">
            <g data-parte="raiz">
                <g data-parte="respira" className="muneco-trazo">
                    <g data-parte="musloB" className="muneco-atras">
                        <line x1="50" y1="66" x2="50" y2="82" />
                        <g data-parte="piernaB"><polyline points="50,82 50,98 45.5,98" /></g>
                    </g>
                    <g data-parte="cuerpo">
                        <g data-parte="brazoB" className="muneco-atras">
                            <line x1="50" y1="41" x2="50" y2="53" />
                            <g data-parte="antebrazoB"><line x1="50" y1="53" x2="50" y2="64" /></g>
                        </g>
                        <line x1="50" y1="37" x2="50" y2="66" />
                        <g data-parte="cabeza">
                            <g data-parte="mirada">
                                <circle cx="50" cy="30" r="7" className="muneco-cabeza" />
                                {tipo === 'planear' && (
                                    <g data-parte="gafas" className="muneco-fino">
                                        <circle cx="47" cy="29.5" r="2.4" />
                                        <circle cx="53.4" cy="29.5" r="2.4" />
                                        <line x1="49.4" y1="29.5" x2="51" y2="29.5" />
                                    </g>
                                )}
                            </g>
                        </g>
                        <g data-parte="brazoA">
                            <line x1="50" y1="41" x2="50" y2="53" />
                            <g data-parte="antebrazoA"><line x1="50" y1="53" x2="50" y2="64" /></g>
                        </g>
                    </g>
                    <g data-parte="musloA">
                        <line x1="50" y1="66" x2="50" y2="82" />
                        <g data-parte="piernaA"><polyline points="50,82 50,98 45.5,98" /></g>
                    </g>
                    {tipo === 'planear' && (
                        <g className="muneco-fino">
                            <g data-parte="burbujas" className="muneco-nube">
                                <circle cx="41.5" cy="24" r="1.3" />
                                <circle cx="38" cy="20.5" r="2" />
                            </g>
                            <g data-parte="nube">
                                <path className="muneco-nube" d="M8,19 a5,5 0 0 1 0,-10 a7,7 0 0 1 12,-4 a6,6 0 0 1 11,3 a5,5 0 0 1 0,11 Z" />
                                <g data-parte="ideaPulso" className="muneco-relleno">
                                    <circle cx="14" cy="13" r="1.4" />
                                    <circle cx="20" cy="13" r="1.4" />
                                    <circle cx="26" cy="13" r="1.4" />
                                </g>
                            </g>
                        </g>
                    )}
                    {tipo === 'informes' && (
                        <g data-parte="tabla" className="muneco-fino">
                            <rect x="26" y="40" width="14" height="17" rx="1.5" className="muneco-tabla" />
                            <rect x="30" y="38.6" width="6" height="2.6" rx="0.8" className="muneco-relleno" />
                            <g data-parte="hoja">
                                <line x1="29" y1="45" x2="37" y2="45" />
                                <line x1="29" y1="48.5" x2="37" y2="48.5" />
                                <line x1="29" y1="52" x2="34" y2="52" />
                            </g>
                        </g>
                    )}
                </g>
            </g>
        </svg>
    );
}

function BotonInicio({ tipo, texto, secuencia, onClick }: {
    tipo: 'planear' | 'informes'; texto: string; secuencia: Secuencia; onClick?: () => void;
}) {
    const { svg, entrar, salir } = useMuneco(secuencia);
    return (
        <button
            type="button"
            data-testid={`inicio-${tipo}`}
            className={`boton-inicio boton-${tipo}`}
            onPointerEnter={entrar}
            onPointerLeave={salir}
            onFocus={entrar}
            onBlur={salir}
            onClick={onClick}
            aria-disabled={onClick ? undefined : true}
            title={onClick ? undefined : 'Próximamente'}
        >
            <span>{texto}</span>
            <Muneco tipo={tipo} svg={svg} />
        </button>
    );
}

export function Inicio() {
    const navegar = useNavigate();
    const { authData } = useAuth();

    return (
        <div className="flex h-full items-center justify-center p-2">
            <div className="flex flex-col w-4/5 h-4/5 gap-5">
                {puedeVer(authData.roles, [ROLES.PLANNER]) && (
                    <BotonInicio tipo="planear" texto="Planear" secuencia={PLANEAR} onClick={() => navegar('/so-movil')} />
                )}
                <BotonInicio tipo="informes" texto="Informes" secuencia={INFORMES} />
            </div>
        </div>
    );
}
