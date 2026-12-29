import { useEffect, useState, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { nombreApp } from '../../core/env';
import { Icon } from '../Common/Icon';
import { BarraVoz, type ControlVoz } from './BarraVoz';
import type { ControlChats } from './ListaChats';
import { Header } from './Header';
import { tituloDeRuta } from './menuItems';
import { Sidebar } from './Sidebar';

const ANCHO_MOVIL = 768;
const esMovil = () => window.innerWidth < ANCHO_MOVIL;
const ASISTENTE_ABIERTO = 'asistente-abierto';

interface MainLayoutProps {
    asistente?: (cerrar: () => void) => ReactNode;
    voz?: ControlVoz;
    chats?: ControlChats;
}

export const MainLayout = ({ asistente, voz, chats }: MainLayoutProps) => {
    const [isMobile, setIsMobile] = useState(esMovil);
    const [asistenteAbierto, setAsistenteAbierto] = useState(() => localStorage.getItem(ASISTENTE_ABIERTO) === 'true');
    const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
    const [isNotificationOpen, setNotificationOpen] = useState(false);
    const titulo = tituloDeRuta(useLocation().pathname);

    useEffect(() => {
        let movil = esMovil();
        const alCambiarTamano = () => {
            if (esMovil() === movil) return;
            movil = !movil;
            setIsMobile(movil);
            setSidebarCollapsed(true);
        };
        window.addEventListener('resize', alCambiarTamano);
        return () => window.removeEventListener('resize', alCambiarTamano);
    }, []);

    useEffect(() => {
        localStorage.setItem(ASISTENTE_ABIERTO, String(asistenteAbierto));
    }, [asistenteAbierto]);

    useEffect(() => {
        document.title = [titulo, nombreApp].filter(Boolean).join(' | ');
    }, [titulo]);

    return (
        <div className="flex min-h-screen bg-gray-pale/50 font-sans relative">
            {isMobile && !sidebarCollapsed && (
                <div
                    className="fixed inset-0 bg-black/40 z-20 backdrop-blur-[2px] transition-opacity duration-300"
                    onClick={() => setSidebarCollapsed(true)}
                    data-testid="layout-sidebar-overlay"
                />
            )}

            <Sidebar
                isCollapsed={sidebarCollapsed}
                isMobile={isMobile}
                onClose={() => setSidebarCollapsed(true)}
                onToggle={() => setSidebarCollapsed(c => !c)}
                chats={chats && { ...chats, abrir: (id) => { chats.abrir(id); setAsistenteAbierto(true); } }}
            />

            <div className="flex-1 flex flex-col min-w-0 relative">
                <Header
                    toggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
                    toggleNotifications={() => setNotificationOpen(!isNotificationOpen)}
                    title={titulo ?? nombreApp}
                    asistente={asistente && { abierto: asistenteAbierto, alternar: () => setAsistenteAbierto((a) => !a), voz }}
                />
                <main className="flex-1 p-2 md:p-4 scroll-smooth">
                    <div className="w-full md:w-[99%] mx-auto h-full">
                        <div className="bg-white rounded-xl shadow-sm border border-gray-soft h-full p-4 transition-all hover:shadow-md">
                            <Outlet context={{ asistenteAbierto: asistente !== undefined && asistenteAbierto }} />
                        </div>
                    </div>
                </main>

                {isNotificationOpen && (
                    <div
                        className="fixed inset-0 bg-black/20 z-40 backdrop-blur-[1px]"
                        onClick={() => setNotificationOpen(false)}
                        data-testid="layout-notifications-overlay"
                    />
                )}

                <div
                    className={`fixed top-0 right-0 h-full w-full sm:w-96 bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${isNotificationOpen ? 'translate-x-0' : 'translate-x-full'}`}
                    data-testid="layout-notifications-panel"
                >
                    <div className="p-4 border-b border-gray-soft flex items-center justify-between">
                        <h2 className="font-bold text-primary-fore text-lg">Notificaciones y alertas</h2>
                        <button
                            onClick={() => setNotificationOpen(false)}
                            aria-label="Cerrar notificaciones"
                            className="h-8 w-8 flex items-center justify-center text-gray hover:text-gray-deep hover:bg-gray-soft rounded-full transition-colors"
                            data-testid="layout-notifications-close-button"
                        >
                            <Icon name="close" size={20} />
                        </button>
                    </div>
                    <div className="p-6">
                        <div className="flex flex-col items-center justify-center h-64 text-gray" data-testid="layout-notifications-empty">
                            <div className="bg-gray-pale p-4 rounded-full mb-3">
                                <Icon name="notifications" size={32} className="text-lite" />
                            </div>
                            <p className="text-sm font-medium">No tiene notificaciones nuevas</p>
                            <p className="text-xs mt-1 text-center max-w-[200px]">Te avisaremos cuando haya actualizaciones importantes en el sistema.</p>
                        </div>
                    </div>
                </div>
            </div>

            {asistente && asistenteAbierto && (
                <aside
                    data-testid="layout-asistente"
                    aria-label="Asistente"
                    className={isMobile
                        ? 'fixed inset-0 z-40 bg-white'
                        : 'sticky top-0 h-screen w-96 flex-shrink-0 border-l border-gray-soft bg-white shadow-sm'}
                >
                    {asistente(() => setAsistenteAbierto(false))}
                </aside>
            )}
            {voz && <BarraVoz voz={voz} panelAbierto={asistenteAbierto} onVerChat={() => setAsistenteAbierto(true)} />}
        </div>
    );
};
