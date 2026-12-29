import { useCallback, useEffect, useRef, useState } from 'react';
import { planeacionService } from '../services/PlaneacionService';
import type { Chat, Mensaje } from '../types/planeacion.types';

const MAX_CHATS = 5;
const LARGO_TITULO = 60;
const CHAT_ABIERTO = 'asistente-chat';

const titular = (texto: string) => (texto.length > LARGO_TITULO ? `${texto.slice(0, LARGO_TITULO - 1).trimEnd()}…` : texto);

// version -1: sus operaciones ya no son los mismos objetos del plan, así que no se pueden revertir y hay que simularlas de nuevo.
const recuperar = (chat: Chat): Chat => ({ ...chat, propuestas: chat.propuestas.map((p) => ({ ...p, version: -1 })) });

export function useChats(guardar: boolean) {
    const [recordado] = useState(() => sessionStorage.getItem(CHAT_ABIERTO));
    const [chats, setChats] = useState<Chat[]>([]);
    const [activo, setActivo] = useState<string>(() => crypto.randomUUID());
    const [sinGuardar, setSinGuardar] = useState(false);
    const guardados = useRef(new Map<string, Chat>());
    const cola = useRef(Promise.resolve());
    const actual = useRef({ chats, activo });
    useEffect(() => { actual.current = { chats, activo }; });

    const encolar = useCallback((tarea: () => Promise<unknown>) => {
        cola.current = cola.current.then(tarea).then(() => setSinGuardar(false), (e: Error) => {
            console.warn('No se guardaron los chats:', e.message);
            setSinGuardar(true);
        });
    }, []);

    useEffect(() => {
        if (!guardar) return;
        let vigente = true;
        planeacionService.chats().then((lista) => {
            if (!vigente) return;
            const { chats: enMemoria, activo: abierto } = actual.current;
            const nuevos = lista.filter((c) => !enMemoria.some((m) => m.id === c.id)).map(recuperar);
            nuevos.forEach((c) => guardados.current.set(c.id, c));
            setChats((previos) => [...previos, ...nuevos].slice(0, MAX_CHATS));
            if (recordado && nuevos.some((c) => c.id === recordado) && !enMemoria.some((c) => c.id === abierto)) setActivo(recordado);
        }).catch((e: Error) => {
            console.warn('No se cargaron los chats:', e.message);
            if (vigente) setSinGuardar(true);
        });
        return () => { vigente = false; };
    }, [guardar, recordado]);

    useEffect(() => {
        if (!guardar) return;
        for (const chat of chats) {
            if (guardados.current.get(chat.id) === chat) continue;
            guardados.current.set(chat.id, chat);
            encolar(() => planeacionService.guardarChat(chat).catch((e) => {
                if (guardados.current.get(chat.id) === chat) guardados.current.delete(chat.id);
                throw e;
            }));
        }
    }, [guardar, chats, encolar]);

    useEffect(() => {
        if (guardar) sessionStorage.setItem(CHAT_ABIERTO, activo);
    }, [guardar, activo]);

    const preguntar = useCallback((id: string, texto: string) => setChats((previos) => {
        const chat = previos.find((c) => c.id === id) ?? { id, titulo: titular(texto), mensajes: [], propuestas: [] };
        return [{ ...chat, mensajes: [...chat.mensajes, { autor: 'planner' as const, texto }] }, ...previos.filter((c) => c.id !== id)].slice(0, MAX_CHATS);
    }), []);

    const cambiar = useCallback((id: string, cambio: (chat: Chat) => Partial<Chat>) =>
        setChats((previos) => previos.map((c) => (c.id === id ? { ...c, ...cambio(c) } : c))), []);

    const responder = useCallback((id: string, mensaje: Mensaje) => setChats((previos) => {
        const chat = previos.find((c) => c.id === id);
        return chat ? [{ ...chat, mensajes: [...chat.mensajes, mensaje] }, ...previos.filter((c) => c !== chat)] : previos;
    }), []);

    const nuevo = useCallback(() => setActivo(crypto.randomUUID()), []);

    const eliminar = useCallback((id: string) => {
        setChats((previos) => previos.filter((c) => c.id !== id));
        guardados.current.delete(id);
        if (actual.current.activo === id) nuevo();
        if (guardar) encolar(() => planeacionService.eliminarChat(id));
    }, [guardar, encolar, nuevo]);

    return { chats, activo, abrir: setActivo, nuevo, eliminar, preguntar, responder, cambiar, sinGuardar };
}
