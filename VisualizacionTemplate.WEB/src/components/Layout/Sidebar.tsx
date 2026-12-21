import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Icon } from '../Common/Icon';
import logo from '../../assets/logo.png';
import { useAuth } from '../../auth/useAuth';
import { menuItems } from './menuItems';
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
}

export const Sidebar = ({ isCollapsed, isMobile, onClose, onToggle }: SidebarProps) => {
    const [expanded, setExpanded] = useState<string[]>([]);
    const { authData } = useAuth();

    const visibleItems = menuItems
        .filter(item => puedeVer(authData.roles, item.roles))
        .map(item => ({
            ...item,
            children: item.children?.filter(child => puedeVer(authData.roles, child.roles)),
        }))
        .filter(item => !item.children || item.children.length > 0);

    const alNavegar = () => {
        if (isMobile) onClose?.();
    };

    const toggleExpand = (title: string) => {
        if (isCollapsed && !isMobile) return;
        setExpanded(prev =>
            prev.includes(title) ? prev.filter(t => t !== title) : [...prev, title]
        );
    };

    const textoOculto = isCollapsed && !isMobile;
    const claseTexto = `whitespace-nowrap transition-opacity duration-200 ${textoOculto ? 'opacity-0' : 'opacity-100 delay-100'}`;

    const sidebarWidth = isCollapsed ? 'w-20' : 'w-72';
    const mobileClasses = isMobile
        ? `fixed inset-y-0 left-0 z-30 transform ${isCollapsed ? '-translate-x-full' : 'translate-x-0'}`
        : 'relative';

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
                {visibleItems.map((item) => (
                    <div key={item.title} className="mb-1">
                        {item.children ? (
                            <div>
                                <button
                                    data-testid={`layout-sidebar-nav-group-${toTestId(item.title)}`}
                                    onClick={() => (!isCollapsed || isMobile) && toggleExpand(item.title)}
                                    className={`w-full flex items-center justify-between px-[22px] py-3 rounded-lg transition-colors ${expanded.includes(item.title) ? 'text-primary-deep bg-primary-pale/50 font-semibold' : 'text-gray hover:bg-gray-pale hover:text-primary'}`}
                                    title={isCollapsed && !isMobile ? item.title : ''}
                                >
                                    <div className="flex items-center gap-3">
                                        {item.icon}
                                        <span aria-hidden={textoOculto} className={`text-sm ${claseTexto}`}>{item.title}</span>
                                    </div>
                                    {(!isCollapsed || isMobile) && (expanded.includes(item.title) ? <Icon name="expand_more" size={16} /> : <Icon name="chevron_right" size={16} />)}
                                </button>

                                <div className={`overflow-hidden transition-all duration-300 ease-in-out ${(!isCollapsed || isMobile) && expanded.includes(item.title) ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}`}>
                                    <div className="ml-4 pl-4 border-l border-gray-soft my-1 space-y-1">
                                        {item.children.map((child) => (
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
                                                {child.title}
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
                ))}
            </nav>
        </div>
    );
};
