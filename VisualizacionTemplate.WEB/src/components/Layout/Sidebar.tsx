import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Icon } from '../Common/Icon';
import logo from '../../assets/logo.png';
import { useAuth } from '../../auth/useAuth';
import { ListaChats, type ControlChats } from './ListaChats';
import { menuItems, type SidebarItem } from './menuItems';
import { puedeVer } from '../../auth/roles';

const toTestId = (s: string) =>
    s.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

interface SidebarProps {
    isCollapsed: boolean;
    isMobile?: boolean;
    onClose?: () => void;
    onToggle?: () => void;
    chats?: ControlChats;
}

export const Sidebar = ({ isCollapsed, isMobile, onClose, onToggle, chats }: SidebarProps) => {
    const [plegados, setPlegados] = useState<string[]>([]);
    const { pathname } = useLocation();
    const { authData } = useAuth();

    const visibleItems: (SidebarItem & { contenido?: ReactNode })[] = menuItems
        .filter(item => puedeVer(authData.roles, item.roles))
        .map(item => ({
            ...item,
            children: item.children?.filter(child => puedeVer(authData.roles, child.roles)),
        }))
        .filter(item => !item.children || item.children.length > 0);

    const alNavegar = () => {
        if (isMobile) onClose?.();
    };

    if (chats) {
        visibleItems.splice(1, 0, {
            title: 'Chats', icon: <Icon name="forum" size={20} />, children: [], contenido: <ListaChats chats={chats} alAbrir={alNavegar} />,
        });
    }

    const textoOculto = isCollapsed && !isMobile;

    const alternarGrupo = (title: string) => {
        if (textoOculto) onToggle?.();
        setPlegados(prev =>
            textoOculto || prev.includes(title) ? prev.filter(t => t !== title) : [...prev, title]
        );
    };

    const claseTexto = `whitespace-nowrap transition-opacity duration-200 ${textoOculto ? 'opacity-0' : 'opacity-100 delay-100'}`;

    const sidebarWidth = isCollapsed ? 'w-20' : 'w-72';
    const mobileClasses = isMobile
        ? `fixed inset-y-0 left-0 z-30 transform ${isCollapsed ? '-translate-x-full' : 'translate-x-0'}`
        : 'sticky top-0 h-screen flex-shrink-0';

    return (
        <div
            data-testid="layout-sidebar-container"
            onClick={e => { if (!(e.target as HTMLElement).closest('a, button')) onToggle?.(); }}
            className={`${sidebarWidth} bg-white flex flex-col shadow-xl transition-all duration-300 ${mobileClasses} overflow-hidden`}
        >
            <div className="px-5 py-6 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <img src={logo} alt="Logo" className="h-10 w-10 object-contain" />
                    <div aria-hidden={textoOculto} className={`leading-tight ${claseTexto}`}>
                        <span className="block font-bold text-primary-fore text-lg">PlannerAI</span>
                        <span className="block font-bold text-primary-fore text-lg">TQ</span>
                    </div>
                </div>
                {isMobile && !isCollapsed && (
                    <button
                        data-testid="layout-sidebar-close-button"
                        onClick={onClose}
                        className="p-2 text-gray hover:bg-gray-pale rounded-full transition-colors"
                    >
                        <Icon name="close" size={20} />
                    </button>
                )}
            </div>

            <nav
                data-testid="layout-sidebar-nav"
                className="flex-1 overflow-y-auto py-4 px-2 overflow-x-hidden"
            >
                {visibleItems.map((item) => {
                    const abierto = !textoOculto && !plegados.includes(item.title);
                    const activo = item.children?.some(child => child.path === pathname);
                    return (
                        <div key={item.title} className="mb-1">
                            {item.children ? (
                                <div>
                                    <button
                                        data-testid={`layout-sidebar-nav-group-${toTestId(item.title)}`}
                                        onClick={() => alternarGrupo(item.title)}
                                        aria-expanded={abierto}
                                        className={`w-full flex items-center justify-between px-[22px] py-3 rounded-lg transition-colors ${activo && !abierto ? 'text-primary bg-primary-pale font-semibold' : 'text-gray hover:bg-gray-pale hover:text-primary'}`}
                                        title={isCollapsed && !isMobile ? item.title : ''}
                                    >
                                        <div className="flex items-center gap-3">
                                            {item.icon}
                                            <span aria-hidden={textoOculto} className={`text-sm ${claseTexto}`}>{item.title}</span>
                                        </div>
                                        {!textoOculto && <Icon name={abierto ? 'expand_more' : 'chevron_right'} size={16} />}
                                    </button>

                                    <div inert={!abierto} className={`overflow-hidden transition-all duration-300 ease-in-out ${abierto ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                                        <div className="ml-4 pl-4 border-l border-gray-soft my-1 space-y-1">
                                            {item.contenido ?? item.children.map((child) => (
                                                <NavLink
                                                    key={child.title}
                                                    to={child.path || '#'}
                                                    onClick={alNavegar}
                                                    data-testid={`layout-sidebar-nav-child-${toTestId(child.title)}`}
                                                    className={({ isActive }) => `
                                                        flex items-center gap-3 px-4 py-2 text-sm rounded-md transition-all
                                                        ${isActive ? 'text-primary bg-primary-pale font-medium' : 'text-gray hover:text-primary hover:bg-gray-pale'}
                                                    `}
                                                >
                                                    {child.icon}
                                                    <span>{child.title}</span>
                                                </NavLink>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <NavLink
                                    to={item.path || '#'}
                                    onClick={alNavegar}
                                    data-testid={`layout-sidebar-nav-link-${toTestId(item.title)}`}
                                    className={({ isActive }) => `
                                        flex items-center gap-3 px-[22px] py-3 rounded-lg text-sm transition-colors
                                        ${isActive ? 'text-primary bg-primary-pale font-semibold' : 'text-gray hover:bg-gray-pale hover:text-primary'}
                                    `}
                                    title={isCollapsed && !isMobile ? item.title : ''}
                                >
                                    {item.icon}
                                    <span aria-hidden={textoOculto} className={claseTexto}>{item.title}</span>
                                </NavLink>
                            )}
                        </div>
                    );
                })}
            </nav>
        </div>
    );
};
