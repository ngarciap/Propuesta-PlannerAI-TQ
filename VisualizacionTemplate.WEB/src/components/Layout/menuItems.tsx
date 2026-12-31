import { ROLES } from '../../auth/roles';
import { Icon } from '../Common/Icon';

export interface SidebarItem {
    title: string;
    icon: React.ReactNode;
    path?: string;
    children?: SidebarItem[];
    roles?: string[];
}

export const menuItems: SidebarItem[] = [
    {
        title: 'Inicio',
        icon: <Icon name="home" size={20} />,
        path: '/'
    },
    {
        title: 'Planeación',
        icon: <Icon name="edit_calendar" size={20} />,
        children: [
            {
                title: 'Gráfica',
                icon: <Icon name="bar_chart" size={20} />,
                path: '/grafica',
                roles: [ROLES.PLANNER]
            },
            {
                title: 'SOMóvil',
                icon: <Icon name="calendar_view_month" size={20} />,
                path: '/so-movil',
                roles: [ROLES.PLANNER]
            },
            {
                title: 'Tabla',
                icon: <Icon name="table_chart" size={20} />,
                path: '/planeacion',
                roles: [ROLES.PLANNER]
            },
            {
                title: 'Viabilidad',
                icon: <Icon name="fact_check" size={20} />,
                path: '/viabilidad',
                roles: [ROLES.PLANNER]
            }
        ]
    },
    {
        title: 'Informes',
        icon: <Icon name="description" size={20} />,
        children: [
            {
                title: 'Análisis Corto Plazo',
                icon: <Icon name="trending_up" size={20} />,
                path: '/informes/analisis-corto-plazo'
            },
            {
                title: 'Análisis Largo Plazo',
                icon: <Icon name="timeline" size={20} />,
                path: '/informes/analisis-largo-plazo'
            },
            {
                title: 'Gráficas 4 en 1',
                icon: <Icon name="grid_view" size={20} />,
                path: '/informes/graficas-4-en-1'
            },
            {
                title: 'Gráficas 4 en 1 Rx',
                icon: <Icon name="medication" size={20} />,
                path: '/informes/graficas-4-en-1-rx'
            },
            {
                title: 'Visuales Presidencia',
                icon: <Icon name="co_present" size={20} />,
                path: '/informes/visuales-presidencia'
            }
        ]
    },
    {
        title: 'Configuración',
        icon: <Icon name="settings" size={20} />,
        children: [
            {
                title: 'Catálogo Herramientas',
                icon: <Icon name="build" size={20} />,
                path: '/herramientas',
                roles: [ROLES.PLANNER]
            },
            {
                title: 'Configuración meses',
                icon: <Icon name="calendar_month" size={20} />,
                path: '/configuracion',
                roles: [ROLES.ADMIN]
            },
            {
                title: 'MER de la App',
                icon: <Icon name="schema" size={20} />,
                path: '/mer',
                roles: [ROLES.ADMIN]
            },
            {
                title: 'Patrón de Diapositivas',
                icon: <Icon name="slideshow" size={20} />,
                path: '/patron-diapositivas',
                roles: [ROLES.ADMIN]
            },
            {
                title: 'HealthCheck',
                icon: <Icon name="monitor_heart" size={20} />,
                path: '/healthcheck',
                roles: [ROLES.ADMIN]
            }
        ]
    }
];

export function tituloDeRuta(ruta: string, items: SidebarItem[] = menuItems): string | null {
    for (const item of items) {
        if (item.path === ruta) return item.title;
        const hijo = item.children && tituloDeRuta(ruta, item.children);
        if (hijo) return `${item.title} > ${hijo}`;
    }
    return null;
}
