import { Icon } from '../Common/Icon';
import { IconoAsistente } from '../Common/IconoAsistente';
import { useAuth } from '../../auth/useAuth';
import { urlCentroAyuda } from '../../shared/utils/centroAyuda';

interface HeaderProps {
    toggleSidebar: () => void;
    toggleNotifications: () => void;
    title: string;
    asistente?: { abierto: boolean; alternar: () => void };
}

export const Header = ({ toggleSidebar, toggleNotifications, title, asistente }: HeaderProps) => {
    const { authData, signout } = useAuth();
    const initials = (authData.username || '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(s => s[0]?.toUpperCase())
        .join('') || 'US';
    return (
        <div className='flex flex-col w-full'>
            <header data-testid="layout-header" className="h-16 bg-secondary-pale border-b border-gray-soft flex items-center justify-between px-4 md:px-8 shadow-sm z-10">
                <div className="flex items-center gap-2 md:gap-4 overflow-hidden">
                    <button
                        onClick={toggleSidebar}
                        aria-label="Mostrar u ocultar el menú"
                        data-testid="layout-header-menu-button"
                        className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-gray hover:bg-gray-pale rounded-lg transition-colors"
                    >
                        <Icon name="menu" size={24} />
                    </button>
                    <h1 data-testid="layout-header-title" className="text-lg md:text-xl text-primary-fore tracking-tight truncate">
                        {title}
                    </h1>
                </div>

                <div className="flex items-center gap-1 md:gap-2">
                    <a
                        href={urlCentroAyuda(authData.roles)}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="layout-header-help-button"
                        aria-label="Centro de Ayuda (se abre en una pestaña nueva)"
                        title="Centro de Ayuda"
                        className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-gray hover:bg-accent-soft hover:text-accent-fore rounded-full transition-colors"
                    >
                        <Icon name="help" size={24} />
                    </a>
                    {asistente && (
                        <button
                            onClick={asistente.alternar}
                            aria-label={asistente.abierto ? 'Cerrar el asistente' : 'Abrir el asistente'}
                            aria-pressed={asistente.abierto}
                            title="Asistente de planeación"
                            data-testid="layout-header-asistente-button"
                            className={`w-10 h-10 flex-shrink-0 flex items-center justify-center rounded-full transition-colors ${asistente.abierto ? 'bg-primary-pale text-primary' : 'text-gray hover:bg-accent-soft hover:text-accent-fore'}`}
                        >
                            <IconoAsistente size={22} />
                        </button>
                    )}
                    <div className="md:mr-2">
                        <button
                            onClick={toggleNotifications}
                            aria-label="Notificaciones"
                            data-testid="layout-header-notifications-button"
                            className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-gray hover:bg-accent-soft hover:text-accent-fore rounded-full transition-colors relative"
                        >
                            <Icon name="notifications" size={24} />
                            <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-berry rounded-full border border-white"></span>
                        </button>
                    </div>

                    <div className="flex items-center gap-2 md:gap-3 pl-2 md:pl-4 border-l border-gray-soft">
                        <div className="text-right hidden xl:block leading-tight">
                            <div data-testid="layout-header-username" className="text-sm font-semibold text-gray-fore">{authData.username || 'Usuario'}</div>
                            <div data-testid="layout-header-email" className="text-xs text-primary font-medium">{authData.email || ''}</div>
                        </div>
                        <div data-testid="layout-header-avatar" className="h-9 w-9 flex-shrink-0 bg-gradient-to-br from-primary-pale to-primary-soft text-primary-deep rounded-full flex items-center justify-center font-bold shadow-inner border border-primary-pale cursor-pointer hover:ring-2 hover:ring-primary-pale transition-all">
                            {initials}
                        </div>
                        <button onClick={signout} aria-label="Cerrar sesión" data-testid="layout-header-logout-button" className="w-10 h-10 flex-shrink-0 flex items-center justify-center text-gray hover:bg-accent-soft hover:text-accent-fore rounded-full transition-colors">
                            <Icon name="logout" size={20} />
                        </button>
                    </div>
                </div>
            </header>
        </div>
    );
};
