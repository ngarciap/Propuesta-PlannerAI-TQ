import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { puedeVer, ROLES } from '../auth/roles';
import { useAuth } from '../auth/useAuth';
import { Icon } from '../components/Common/Icon';
import { usePlanes } from '../modules/planeacion/pages/usePlanes';

const ALTURAS = [38, 60, 63, 48, 32, 35, 57, 79, 82, 66, 51, 54, 77, 99, 101, 85, 70, 74];
const MESES_REALES = 12;
const puntos = (desde: number, hasta: number) =>
    ALTURAS.map((alto, i) => `${48 + i * 30},${138 - alto}`).slice(desde, hasta).join(' ');

function IlustracionSoMovil() {
    return (
        <svg viewBox="0 0 600 168" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className="h-full w-full">
            {ALTURAS.map((alto, i) => (
                <rect key={i} x={40 + i * 30} y={150 - alto} width="16" height={alto} rx="3" className="fill-white" opacity={i < MESES_REALES ? 0.16 : 0.42} />
            ))}
            <polyline points={puntos(0, MESES_REALES)} fill="none" strokeWidth="2.5" className="stroke-accent-soft" />
            <polyline points={puntos(MESES_REALES - 1, ALTURAS.length)} fill="none" strokeWidth="2.5" strokeDasharray="6 5" className="stroke-white" />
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
        id: 'somovil',
        ruta: '/so-movil',
        titulo: 'Planeación SOMóvil',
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
        titulo: 'Planeación Tabla',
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
    {
        id: 'grafica',
        ruta: '/grafica',
        titulo: 'Gráfica',
        icono: 'bar_chart',
        descripcion: 'Planee sobre la gráfica de Mercados TQ y vea moverse las barras y los objetivos.',
        datos: [
            ['Se planea', 'Mercado, participación y evacuación'],
            ['Nivel', 'Mercado y marca, por mes'],
            ['Compara con', 'Real, PPTO, competidores y tendencias'],
        ],
        accion: 'Abrir Gráfica',
        fondo: 'from-primary-fore via-primary-deep to-primary',
        ilustracion: <IlustracionGrafica />,
    },
];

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
                </>
            )}
            <div data-testid="inicio-informes" aria-disabled="true" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-dashed border-lite px-6 py-4 text-gray">
                <Icon name="monitoring" aria-hidden="true" />
                <h3 className="text-base text-gray-fore">Informes</h3>
                <span>Consulta de resultados del plan</span>
                <span className="ml-auto rounded-md bg-gray-soft px-2.5 py-1 text-sm">Próximamente</span>
            </div>
        </div>
    );
}
