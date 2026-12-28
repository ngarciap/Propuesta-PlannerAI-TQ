import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { puedeVer, ROLES } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import { Icon } from '../components/Common/Icon';
import { menuItems } from '../components/Layout/menuItems';
import { usePlanes } from '../modules/planeacion/pages/usePlanes';

const ALTURAS = [38, 60, 63, 48, 32, 35, 57, 79, 82, 66, 51, 54, 77, 99, 101, 85, 70, 74];
const MESES_REALES = 12;

const ANCHOS_DE_CIFRA = [26, 32, 29, 36, 30, 34, 27, 38];
const COLUMNA_MESES = 4;
const COLUMNA_PROYECCION = 7;

const opacidadSoMovil = (columna: number, trimestre: boolean) => {
    if (columna === COLUMNA_PROYECCION) return trimestre ? 0.95 : 0.6;
    if (columna === COLUMNA_MESES) return trimestre ? 0.75 : 0.5;
    if (columna > COLUMNA_MESES) return trimestre ? 0.4 : 0.2;
    return trimestre ? 0.28 : 0.1;
};

function IlustracionSoMovil() {
    return (
        <svg viewBox="0 0 600 168" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="h-full w-full">
            {Array.from({ length: 9 }, (_, columna) => {
                const proyeccion = columna === COLUMNA_PROYECCION;
                const meses = columna === COLUMNA_MESES;
                return (
                    <g key={columna} transform={`translate(${43 + columna * 58} 0)`} className={proyeccion ? 'fill-accent-soft' : 'fill-white'}>
                        <rect y="12" width="50" height="17" rx="3" opacity={proyeccion ? 1 : meses ? 0.75 : 0.5} />
                        {ANCHOS_DE_CIFRA.map((_, fila) => {
                            const y = 34 + fila * 15.5;
                            const ancho = ANCHOS_DE_CIFRA[(fila * 3 + columna) % ANCHOS_DE_CIFRA.length];
                            return (
                                <g key={fila}>
                                    <rect y={y} width="50" height="12" rx="2" opacity={opacidadSoMovil(columna, fila % 4 === 3)} />
                                    {!meses && (
                                        <rect x={45 - ancho} y={y + 4.5} width={ancho} height="3" rx="1.5" className={proyeccion ? 'fill-secondary' : undefined} opacity={proyeccion ? 0.8 : 0.55} />
                                    )}
                                </g>
                            );
                        })}
                    </g>
                );
            })}
        </svg>
    );
}

function IlustracionGrafica() {
    return (
        <svg viewBox="0 0 600 168" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="h-full w-full">
            {ALTURAS.map((alto, i) => (
                <rect key={i} x={40 + i * 30} y={150 - alto} width="10" height={alto} className="fill-white" opacity={i < MESES_REALES ? 0.2 : 0.45} />
            ))}
            <line x1="45" y1="104" x2="555" y2="52" strokeWidth="2.5" strokeDasharray="8 4" className="stroke-white" />
            {ALTURAS.slice(MESES_REALES).map((alto, i) => (
                <rect key={i} x={401 + i * 30} y={104 - alto / 4} width="8" height="8" className="origin-center rotate-45 fill-accent-soft [transform-box:fill-box]" />
            ))}
        </svg>
    );
}

const CELDAS_RESALTADAS = ['1-5', '1-6', '1-7', '1-8', '3-6'];
const opacidadDeCelda = (fila: number, columna: number) => {
    if (CELDAS_RESALTADAS.includes(`${fila}-${columna}`)) return 0.62;
    return fila === 0 || columna === 0 ? 0.3 : 0.12;
};

function IlustracionTabla() {
    return (
        <svg viewBox="0 0 600 168" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="h-full w-full">
            {Array.from({ length: 45 }, (_, i) => {
                const fila = Math.floor(i / 9);
                const columna = i % 9;
                return <rect key={i} x={40 + columna * 58} y={22 + fila * 26} width="52" height="20" rx="4" className="fill-white" opacity={opacidadDeCelda(fila, columna)} />;
            })}
        </svg>
    );
}

interface TarjetaProps {
    id: string;
    ruta: string;
    titulo: string;
    icono: string;
    descripcion: string;
    datos: [string, string][];
    accion: string;
    fondo: string;
    ilustracion: ReactNode;
}

const TARJETAS: TarjetaProps[] = [
    {
        id: 'grafica',
        ruta: '/grafica',
        titulo: 'Planeación desde la Gráfica',
        icono: 'bar_chart',
        descripcion: 'Planee sobre la gráfica de Mercados TQ y vea moverse las barras y los objetivos.',
        datos: [
            ['Se planea', 'Mercado y participación'],
            ['Nivel', 'Mercado y marca, por mes'],
            ['Compara con', 'Real, PPTO, competidores y tendencias'],
        ],
        accion: 'Abrir Gráfica',
        fondo: 'from-primary-fore via-primary-deep to-primary',
        ilustracion: <IlustracionGrafica />,
    },
    {
        id: 'somovil',
        ruta: '/so-movil',
        titulo: 'Planeación desde SOMóvil',
        icono: 'calendar_view_month',
        descripcion: 'Proyecte el mercado mes a mes frente a la historia, el presupuesto y las revisiones.',
        datos: [
            ['Se planea', 'Mercado del año siguiente'],
            ['Nivel', 'País, línea, mercado y tipo de venta'],
            ['Compara con', '5 años de real, PPTO y revisiones'],
        ],
        accion: 'Abrir SOMóvil',
        fondo: 'from-secondary-fore via-secondary to-primary',
        ilustracion: <IlustracionSoMovil />,
    },
    {
        id: 'tabla',
        ruta: '/planeacion',
        titulo: 'Planeación Tabular',
        icono: 'table_chart',
        descripcion: 'Trabaje el plan completo por marca en la cuadrícula y vea el efecto en los tableros.',
        datos: [
            ['Se planea', 'Mercado, participación, evacuación y cobertura'],
            ['Nivel', 'Marca, por mes, trimestre y año'],
            ['Incluye', 'Marcas foco, inventario y 5 tableros'],
        ],
        accion: 'Abrir Tabla',
        fondo: 'from-accent-fore via-accent-deep to-accent',
        ilustracion: <IlustracionTabla />,
    },
];

function Lienzo({ fondo, children }: { fondo: string; children: ReactNode }) {
    return (
        <svg viewBox="0 0 240 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={`aspect-5/2 w-full ${fondo}`}>
            {children}
        </svg>
    );
}

function CuatroGraficos({ barra, linea }: { barra: string; linea: string }) {
    return [[52, 10], [124, 10], [52, 51], [124, 51]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
            <rect width="64" height="35" rx="4" className="fill-white" />
            {[10, 16, 13, 22, 19].map((alto, j) => (
                <rect key={j} x={8 + j * 10} y={30 - alto} width="6" height={alto} rx="1" className={barra} opacity={(i + j) % 2 ? 0.75 : 0.4} />
            ))}
            <polyline points={i % 2 ? '8,10 22,14 36,8 56,5' : '8,16 22,10 36,12 56,5'} fill="none" strokeWidth="2" className={linea} />
        </g>
    ));
}

const ILUSTRACIONES: Record<string, ReactNode> = {
    '/informes/analisis-corto-plazo': (
        <Lienzo fondo="bg-primary-soft">
            {[24, 34, 29, 44, 52, 62].map((alto, i) => (
                <rect key={i} x={45 + i * 26} y={86 - alto} width="16" height={alto} rx="3" className="fill-primary" opacity={0.25 + i * 0.1} />
            ))}
            <polyline points="53,52 79,42 105,46 131,31 157,23 183,13" fill="none" strokeWidth="2.5" className="stroke-primary-deep" />
            <circle cx="183" cy="13" r="4" className="fill-primary-deep" />
        </Lienzo>
    ),
    '/informes/analisis-largo-plazo': (
        <Lienzo fondo="bg-accent-soft">
            <path d="M0 74 L40 64 L80 68 L120 48 L160 40 V96 H0 Z" className="fill-accent" opacity="0.35" />
            <path d="M160 40 L200 28 L240 14 V96 H160 Z" className="fill-accent" opacity="0.15" />
            <polyline points="0,74 40,64 80,68 120,48 160,40" fill="none" strokeWidth="2.5" className="stroke-accent-deep" />
            <polyline points="160,40 200,28 240,14" fill="none" strokeWidth="2.5" strokeDasharray="6 5" className="stroke-accent-deep" />
            <circle cx="160" cy="40" r="4" className="fill-accent-deep" />
        </Lienzo>
    ),
    '/informes/graficas-4-en-1': (
        <Lienzo fondo="bg-secondary-soft">
            <CuatroGraficos barra="fill-primary" linea="stroke-secondary" />
        </Lienzo>
    ),
    '/informes/graficas-4-en-1-rx': (
        <Lienzo fondo="bg-teal/20">
            <CuatroGraficos barra="fill-teal" linea="stroke-accent-deep" />
            <g transform="rotate(-35 120 48)" strokeWidth="3" className="stroke-white">
                <rect x="96" y="37" width="48" height="22" rx="11" className="fill-white" />
                <path d="M120 37 H107 A11 11 0 0 0 107 59 H120 Z" className="fill-accent-deep" />
                <path d="M120 37 H133 A11 11 0 0 1 133 59 H120 Z" className="fill-teal" />
            </g>
        </Lienzo>
    ),
    '/informes/visuales-presidencia': (
        <Lienzo fondo="bg-primary-soft">
            <rect x="50" y="10" width="140" height="76" rx="6" className="fill-white" />
            <rect x="62" y="19" width="56" height="5" rx="2.5" className="fill-secondary" />
            <circle cx="87" cy="54" r="17" fill="none" strokeWidth="9" className="stroke-primary-soft" />
            <circle cx="87" cy="54" r="17" fill="none" strokeWidth="9" pathLength="100" strokeDasharray="68 32" transform="rotate(-90 87 54)" className="stroke-primary" />
            {[18, 28, 23, 38].map((alto, i) => (
                <rect key={i} x={124 + i * 14} y={75 - alto} width="9" height={alto} rx="2" className="fill-secondary" opacity={0.4 + i * 0.2} />
            ))}
        </Lienzo>
    ),
};

const INFORMES = menuItems.find((grupo) => grupo.title === 'Informes')?.children ?? [];

function Tarjeta({ id, ruta, titulo, icono, descripcion, datos, accion, fondo, ilustracion }: TarjetaProps) {
    return (
        <article className="relative flex flex-col overflow-hidden rounded-2xl border border-secondary-soft bg-white shadow-sm transition duration-200 hover:border-primary hover:shadow-xl has-focus-visible:border-primary has-focus-visible:shadow-xl has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
            <div className={`h-42 bg-linear-to-r ${fondo}`}>{ilustracion}</div>
            <div className="flex flex-1 flex-col gap-3.5 px-6 py-5">
                <h3 className="flex items-center gap-2.5 text-primary-fore">
                    <Icon name={icono} aria-hidden="true" />
                    <Link to={ruta} data-testid={`inicio-${id}`} className="outline-none after:absolute after:inset-0">{titulo}</Link>
                </h3>
                <p>{descripcion}</p>
                <dl className="grid grid-cols-[6rem_1fr] gap-x-3 gap-y-2 border-t border-gray-soft pt-3.5 text-sm">
                    {datos.map(([nombre, valor]) => (
                        <div key={nombre} className="contents">
                            <dt className="text-gray">{nombre}</dt>
                            <dd className="font-semibold">{valor}</dd>
                        </div>
                    ))}
                </dl>
                <span aria-hidden="true" className="mt-auto flex items-center gap-1.5 pt-1 font-bold text-primary">
                    {accion}
                    <Icon name="arrow_forward" size={20} />
                </span>
            </div>
        </article>
    );
}

export function Inicio() {
    const { authData } = useAuth();
    const { guardados } = usePlanes();
    const planner = puedeVer(authData.roles, [ROLES.PLANNER]);
    const conPlan = Object.values(guardados).filter((p) => p.operaciones.length > 0).length;

    return (
        <div className="@container flex flex-col gap-5 p-2">
            {planner && (
                <>
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div>
                            <h2 className="text-primary-fore">¿Qué va a planear hoy?</h2>
                            <p className="text-gray">Elija el espacio de trabajo. Los tres comparten el mismo plan.</p>
                        </div>
                        {conPlan > 0 && (
                            <span data-testid="inicio-planes-guardados" className="flex items-center gap-2 rounded-lg border border-secondary-soft bg-secondary-pale px-3.5 py-2 text-sm text-secondary">
                                <Icon name="cloud_done" size={18} aria-hidden="true" />
                                {conPlan === 1 ? '1 plan guardado' : `${conPlan} planes guardados`}
                            </span>
                        )}
                    </div>
                    <div className="grid gap-5 @3xl:grid-cols-2 @5xl:grid-cols-3">
                        {TARJETAS.map((t) => <Tarjeta key={t.id} {...t} />)}
                    </div>
                    <hr className="mt-5 border-lite" />
                </>
            )}
            <section data-testid="inicio-informes" aria-labelledby="inicio-informes-titulo" className="mt-2 flex flex-col gap-4 rounded-2xl border border-secondary-soft bg-secondary-pale px-6 py-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Icon name="monitoring" aria-hidden="true" className="text-secondary" />
                    <h2 id="inicio-informes-titulo" className="text-primary-fore">Informes</h2>
                    <span className="text-gray">Consulta de resultados del plan</span>
                    <span className="ml-auto rounded-md bg-white px-2.5 py-1 text-sm text-gray">Próximamente</span>
                </div>
                <ul className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-5">
                    {INFORMES.map(({ title, icon, path = '' }) => (
                        <li key={path} className="flex">
                            <Link
                                to={path}
                                data-testid={`inicio-informe-${path.split('/').pop()}`}
                                className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-secondary-soft bg-white text-sm font-semibold text-primary-fore transition duration-200 hover:border-primary hover:shadow-md focus-visible:border-primary focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                                {ILUSTRACIONES[path]}
                                <span className="flex flex-1 items-center gap-2.5 px-4 py-3.5">
                                    <span aria-hidden="true" className="flex text-primary">{icon}</span>
                                    {title}
                                    <Icon name="arrow_forward" size={18} aria-hidden="true" className="ml-auto text-primary" />
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
