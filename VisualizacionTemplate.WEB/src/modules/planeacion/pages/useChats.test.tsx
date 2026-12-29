import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MainLayout } from '../../../components/Layout/MainLayout';
import { planeacionService } from '../services/PlaneacionService';
import type { Chat, RespuestaAsistente } from '../types/planeacion.types';
import { AsistenteProvider } from './AsistenteContext';
import { BLOQUE, CONTEXTOS, GRAFICO, RESPUESTA } from './datosDePrueba';
import { PanelAsistente } from './PanelAsistente';
import PlaneacionPage from './PlaneacionPage';
import { PlanesProvider } from './PlanesContext';
import { useAsistente } from './useAsistente';

const SIMPLE: RespuestaAsistente = { ...RESPUESTA, propuesta: null, viabilidad: null };
const CONTEXTO = { pais: 'Colombia', linea: 'Analgésicos', tipo_venta: 'Comercial', ano: 2027 };
const guardado = (n: number, extra: Partial<Chat> = {}): Chat => ({
    id: `00000000-0000-4000-8000-00000000000${n}`, titulo: `Guardado ${n}`, mensajes: [{ autor: 'planner', texto: `pregunta ${n}` }], propuestas: [], ...extra,
});

function Marco({ bloqueado = false }: { bloqueado?: boolean }) {
    const a = useAsistente();
    const chats = {
        lista: a.chats, activo: a.chatActivo, ocupados: a.chatsPensando, sinGuardar: a.chatsSinGuardar, bloqueado,
        abrir: a.abrirChat, renombrar: a.renombrarChat, eliminar: a.eliminarChat,
    };
    return <MainLayout chats={chats} asistente={(cerrar) => <PanelAsistente onCerrar={cerrar} conversando={bloqueado} />} />;
}

async function montar(bloqueado = false) {
    await act(async () => {
        render(
            <MemoryRouter>
                <PlanesProvider><AsistenteProvider guardarChats>
                    <Routes><Route path="/" element={<Marco bloqueado={bloqueado} />}><Route index element={<PlaneacionPage />} /></Route></Routes>
                </AsistenteProvider></PlanesProvider>
            </MemoryRouter>,
        );
    });
    if (screen.queryByTestId('asistente-entrada')) await waitFor(() => expect(screen.getByTestId('asistente-entrada')).toBeEnabled());
}

const escribir = (texto: string) => userEvent.type(screen.getByTestId('asistente-entrada'), `${texto}{Enter}`);
const titulos = () => screen.queryAllByTestId(/^chats-abrir-/).map((b) => b.textContent);

describe('chats', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
        localStorage.setItem('asistente-abierto', 'true');
        vi.spyOn(planeacionService, 'planes').mockResolvedValue([]);
        vi.spyOn(planeacionService, 'contextos').mockResolvedValue(CONTEXTOS);
        vi.spyOn(planeacionService, 'calcular').mockResolvedValue(BLOQUE);
        vi.spyOn(planeacionService, 'tablero').mockResolvedValue(GRAFICO);
        vi.spyOn(planeacionService, 'mensaje').mockResolvedValue(SIMPLE);
        vi.spyOn(planeacionService, 'chats').mockResolvedValue([]);
        vi.spyOn(planeacionService, 'guardarChat').mockResolvedValue(null);
        vi.spyOn(planeacionService, 'eliminarChat').mockResolvedValue(null);
    });

    it('RN-148 un chat aparece en el menú con su primer mensaje y se guarda con la respuesta; vacío no cuenta', async () => {
        await montar();
        expect(screen.getByTestId('chats-vacio')).toBeInTheDocument();

        await escribir('¿Cómo está el mercado?');
        await screen.findByTestId('asistente-mensaje-1');

        expect(titulos()).toEqual(['¿Cómo está el mercado?']);
        await waitFor(() => expect(vi.mocked(planeacionService.guardarChat).mock.lastCall![0].mensajes).toHaveLength(2));
        await userEvent.click(screen.getByTestId('asistente-nuevo-chat'));
        expect(screen.queryByTestId('asistente-mensaje-0')).toBeNull();
        expect(titulos()).toHaveLength(1);
    });

    it('RN-148 un chat nuevo no lleva el historial del anterior', async () => {
        await montar();
        await escribir('primero');
        await screen.findByTestId('asistente-mensaje-1');
        await userEvent.click(screen.getByTestId('asistente-nuevo-chat'));
        await escribir('segundo');
        await screen.findByTestId('asistente-mensaje-1');

        expect(vi.mocked(planeacionService.mensaje).mock.lastCall![3]?.historial).toBeUndefined();
        expect(titulos()).toEqual(['segundo', 'primero']);
    });

    it('RN-149 al crear el sexto sale el que lleva más tiempo sin mensajes', async () => {
        vi.mocked(planeacionService.chats).mockResolvedValue([1, 2, 3, 4, 5].map((n) => guardado(n)));
        await montar();

        await escribir('nuevo');

        expect(titulos()).toEqual(['nuevo', 'Guardado 1', 'Guardado 2', 'Guardado 3', 'Guardado 4']);
        expect(planeacionService.eliminarChat).not.toHaveBeenCalled();
    });

    it('RN-148 la respuesta llega al chat donde se preguntó aunque se abra otro', async () => {
        vi.mocked(planeacionService.chats).mockResolvedValue([guardado(1)]);
        let responder: (r: RespuestaAsistente) => void = () => {};
        vi.mocked(planeacionService.mensaje).mockReturnValue(new Promise((r) => { responder = r; }));
        await montar();
        await escribir('lenta');
        expect(screen.getByTestId('asistente-pensando')).toBeInTheDocument();

        await userEvent.click(screen.getByTestId('chats-abrir-1'));
        expect(screen.queryByTestId('asistente-pensando')).toBeNull();
        await act(async () => responder({ ...SIMPLE, texto: 'respuesta tardía' }));
        expect(screen.queryByText('respuesta tardía')).toBeNull();

        await userEvent.click(screen.getByTestId('chats-abrir-0'));
        expect(screen.getByText('respuesta tardía')).toBeInTheDocument();
    });

    it('RN-148 abrir un chat del menú abre el panel', async () => {
        localStorage.setItem('asistente-abierto', 'false');
        vi.mocked(planeacionService.chats).mockResolvedValue([guardado(1)]);
        await montar();
        expect(screen.queryByTestId('asistente-panel')).toBeNull();

        await userEvent.click(await screen.findByTestId('chats-abrir-0'));

        expect(screen.getByTestId('asistente-mensaje-0')).toHaveTextContent('pregunta 1');
        expect(screen.getByTestId('chats-abrir-0')).toHaveAttribute('aria-current', 'true');
    });

    it('RN-148 al recargar vuelve el chat abierto; lo aplicado antes no se puede revertir y lo pendiente se simula de nuevo', async () => {
        const propuesta = { contexto: CONTEXTO, propuesta: RESPUESTA.propuesta!, version: 0 };
        const chat = guardado(1, {
            mensajes: [{ autor: 'asistente', texto: 'a', propuestaId: 1 }, { autor: 'asistente', texto: 'b', propuestaId: 2 }],
            propuestas: [{ ...propuesta, id: 1, estado: 'aplicada' }, { ...propuesta, id: 2, estado: 'pendiente' }],
        });
        sessionStorage.setItem('asistente-chat', chat.id);
        vi.mocked(planeacionService.chats).mockResolvedValue([chat]);
        const simular = vi.spyOn(planeacionService, 'simular').mockResolvedValue(RESPUESTA.propuesta!.simulacion);
        await montar();

        expect(await screen.findByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        expect(screen.queryByTestId('propuesta-1-revertir')).toBeNull();
        await userEvent.click(screen.getByTestId('propuesta-2-aprobar'));
        expect(simular).toHaveBeenCalled();
        expect(screen.getByTestId('propuesta-2')).toHaveAttribute('data-estado-propuesta', 'pendiente');
        await userEvent.click(screen.getByTestId('propuesta-2-aprobar'));
        await waitFor(() => expect(screen.getByTestId('propuesta-2-revertir')).toBeInTheDocument());
    });

    it('RN-150 renombra y elimina con confirmación, sin colapsar el menú', async () => {
        vi.mocked(planeacionService.chats).mockResolvedValue([guardado(1), guardado(2)]);
        await montar();
        await userEvent.click(screen.getByTestId('layout-header-menu-button'));
        await userEvent.click(await screen.findByTestId('chats-opciones-1'));
        await userEvent.click(screen.getByTestId('chats-renombrar-1'));
        await userEvent.clear(screen.getByTestId('chats-dialogo-nombre'));
        await userEvent.click(screen.getByTestId('chats-dialogo-confirm-button'));
        expect(screen.getByText('Escriba un nombre.')).toBeInTheDocument();
        await userEvent.type(screen.getByTestId('chats-dialogo-nombre'), 'Plan Ecuador{Enter}');

        expect(titulos()).toEqual(['Guardado 1', 'Plan Ecuador']);
        await waitFor(() => expect(planeacionService.guardarChat).toHaveBeenLastCalledWith(expect.objectContaining({ titulo: 'Plan Ecuador' })));

        await userEvent.click(screen.getByTestId('chats-abrir-1'));
        await userEvent.click(screen.getByTestId('chats-opciones-1'));
        await userEvent.click(screen.getByTestId('chats-eliminar-1'));
        expect(planeacionService.eliminarChat).not.toHaveBeenCalled();
        await userEvent.click(screen.getByTestId('chats-dialogo-confirm-button'));

        expect(titulos()).toEqual(['Guardado 1']);
        expect(screen.queryByTestId('asistente-mensaje-0')).toBeNull();
        await waitFor(() => expect(planeacionService.eliminarChat).toHaveBeenCalledWith(guardado(2).id));
        expect(screen.getByTestId('layout-sidebar-container')).toHaveClass('w-72');
    });

    it('RN-151 si no se puede guardar, el menú lo dice y el siguiente cambio lo reintenta', async () => {
        vi.mocked(planeacionService.guardarChat).mockRejectedValue(new Error('no disponible'));
        await montar();
        await escribir('hola');
        await screen.findByTestId('asistente-mensaje-1');
        expect(await screen.findByTestId('chats-sin-guardar')).toBeInTheDocument();

        vi.mocked(planeacionService.guardarChat).mockResolvedValue(null);
        await escribir('otra');
        await waitFor(() => expect(screen.queryByTestId('chats-sin-guardar')).toBeNull());
    });

    it('RN-150 durante una conversación por voz no se cambia de chat ni se crea otro', async () => {
        vi.mocked(planeacionService.chats).mockResolvedValue([guardado(1)]);
        await montar(true);

        expect(await screen.findByTestId('chats-abrir-0')).toBeDisabled();
        expect(screen.getByTestId('asistente-nuevo-chat')).toBeDisabled();
    });
});
