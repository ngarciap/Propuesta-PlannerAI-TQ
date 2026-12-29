import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../Common/Icon';
import { Input } from '../Common/Input';
import { Modal } from '../Common/Modal';

const MAX_TITULO = 80;

export interface ControlChats {
    lista: { id: string; titulo: string }[];
    activo: string;
    ocupados: string[];
    bloqueado: boolean;
    sinGuardar: boolean;
    abrir: (id: string) => void;
    renombrar: (id: string, titulo: string) => void;
    eliminar: (id: string) => void;
}

const ACCION = 'flex items-center gap-1 rounded px-2 py-1 text-xs text-gray hover:bg-gray-pale hover:text-primary disabled:opacity-40';

export function ListaChats({ chats, alAbrir }: { chats: ControlChats; alAbrir: () => void }) {
    const [opciones, setOpciones] = useState<string | null>(null);
    const [dialogo, setDialogo] = useState<{ accion: 'renombrar' | 'eliminar'; id: string; titulo: string } | null>(null);
    const cerrar = () => { setDialogo(null); setOpciones(null); };
    const titulo = dialogo?.titulo.trim() ?? '';

    const confirmar = () => {
        if (!dialogo || !titulo) return;
        if (dialogo.accion === 'renombrar') chats.renombrar(dialogo.id, titulo);
        else chats.eliminar(dialogo.id);
        cerrar();
    };

    return (
        <>
            {chats.lista.length === 0 && <p data-testid="chats-vacio" className="px-4 py-2 text-xs text-gray">Aún no tiene chats.</p>}
            {chats.lista.map(({ id, titulo: nombre }, i) => {
                const activo = id === chats.activo;
                return (
                    <div key={id} data-testid={`chats-item-${i}`}>
                        <div className={`flex items-center rounded-md text-sm ${activo ? 'bg-primary-pale font-medium text-primary' : 'text-gray hover:bg-gray-pale hover:text-primary'}`}>
                            <button type="button" data-testid={`chats-abrir-${i}`} disabled={chats.bloqueado} aria-current={activo || undefined}
                                title={chats.bloqueado ? 'Termine la conversación por voz para cambiar de chat' : nombre}
                                onClick={() => { chats.abrir(id); alAbrir(); }}
                                className="min-w-0 flex-1 truncate py-2 pl-4 text-left disabled:opacity-40">{nombre}</button>
                            <button type="button" data-testid={`chats-opciones-${i}`} aria-label={`Opciones de ${nombre}`} aria-expanded={opciones === id}
                                onClick={() => setOpciones(opciones === id ? null : id)}
                                className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md">
                                <Icon name="more_horiz" size={18} />
                            </button>
                        </div>
                        {opciones === id && (
                            <div className="flex gap-1 py-1 pl-3">
                                <button type="button" data-testid={`chats-renombrar-${i}`} className={ACCION}
                                    onClick={() => setDialogo({ accion: 'renombrar', id, titulo: nombre })}>
                                    <Icon name="edit" size={14} /> Renombrar
                                </button>
                                <button type="button" data-testid={`chats-eliminar-${i}`} className={ACCION}
                                    disabled={chats.ocupados.includes(id) || (activo && chats.bloqueado)}
                                    onClick={() => setDialogo({ accion: 'eliminar', id, titulo: nombre })}>
                                    <Icon name="delete" size={14} /> Eliminar
                                </button>
                            </div>
                        )}
                    </div>
                );
            })}
            {chats.lista.length > 0 && !chats.sinGuardar && <p className="px-4 py-1 text-xs text-gray">Se guardan los 5 más recientes.</p>}
            {chats.sinGuardar && <p role="status" data-testid="chats-sin-guardar" className="px-4 py-1 text-xs text-warning-fore">No se están guardando: se pierden al recargar.</p>}
            {dialogo && createPortal(
                // Los clics de un portal suben por React hasta el menú, que se colapsaría.
                <div onClick={(e) => e.stopPropagation()}>
                    <Modal isOpen testId="chats-dialogo" onClose={cerrar} onConfirm={confirmar}
                        title={dialogo.accion === 'renombrar' ? 'Renombrar chat' : 'Eliminar chat'}
                        confirmText={dialogo.accion === 'renombrar' ? 'Guardar' : 'Eliminar'}
                        variant={dialogo.accion === 'renombrar' ? 'primary' : 'danger'}>
                        {dialogo.accion === 'renombrar' ? (
                            <form onSubmit={(e) => { e.preventDefault(); confirmar(); }}>
                                <Input label="Nombre" aria-label="Nombre" data-testid="chats-dialogo-nombre" autoFocus maxLength={MAX_TITULO}
                                    value={dialogo.titulo} onChange={(e) => setDialogo({ ...dialogo, titulo: e.target.value })}
                                    error={titulo ? undefined : 'Escriba un nombre.'} />
                            </form>
                        ) : <p>Se eliminará «{dialogo.titulo}» y no se podrá recuperar. El plan no cambia.</p>}
                    </Modal>
                </div>,
                document.body,
            )}
        </>
    );
}
