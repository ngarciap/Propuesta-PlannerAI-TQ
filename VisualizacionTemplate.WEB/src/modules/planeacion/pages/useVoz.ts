import { useCallback, useEffect, useRef, useState } from 'react';

const IDIOMA = 'es-CO';

interface ResultadoReconocimiento {
    readonly isFinal: boolean;
    readonly 0: { readonly transcript: string };
}

export interface EventoReconocimiento {
    readonly resultIndex: number;
    readonly results: ArrayLike<ResultadoReconocimiento>;
}

export interface Reconocimiento {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: ((evento: EventoReconocimiento) => void) | null;
    onerror: ((evento: { error: string }) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
}

type ConstructorReconocimiento = new () => Reconocimiento;

declare global {
    interface Window {
        SpeechRecognition?: ConstructorReconocimiento;
        webkitSpeechRecognition?: ConstructorReconocimiento;
    }
}

const constructor = (): ConstructorReconocimiento | undefined => window.SpeechRecognition ?? window.webkitSpeechRecognition;

const SILENCIOS_MAXIMOS = 2;

export function useVoz(onTranscripcion: (texto: string) => void, onConversar?: (texto: string) => Promise<string | null>) {
    const soportado = constructor() !== undefined;
    const [escuchando, setEscuchando] = useState(false);
    const [conversando, setConversando] = useState(false);
    const [hablando, setHablando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const reconocimiento = useRef<Reconocimiento | null>(null);
    const activa = useRef(false);
    const turnoDeLectura = useRef(0);
    const leyendo = useRef(false);
    const silencios = useRef(0);
    const alTranscribir = useRef(onTranscripcion);
    const alConversar = useRef(onConversar);
    const turno = useRef<() => void>(() => undefined);
    useEffect(() => {
        alTranscribir.current = onTranscripcion;
        alConversar.current = onConversar;
    });

    const detener = useCallback(() => reconocimiento.current?.stop(), []);

    const cancelarLectura = useCallback(() => {
        turnoDeLectura.current++;
        setHablando(false);
        // La lectura es del navegador, no de este hook: cancelarla sin haber leído cortaría la de otro.
        if (leyendo.current && 'speechSynthesis' in window) window.speechSynthesis.cancel();
        leyendo.current = false;
    }, []);

    const terminar = useCallback(() => {
        activa.current = false;
        setConversando(false);
        cancelarLectura();
        reconocimiento.current?.stop();
    }, [cancelarLectura]);

    const hablar = useCallback((texto: string, alTerminar?: () => void) => {
        if (!('speechSynthesis' in window)) {
            alTerminar?.();
            return;
        }
        window.speechSynthesis.cancel();
        const turno = ++turnoDeLectura.current;
        const frase = new SpeechSynthesisUtterance(texto);
        frase.lang = IDIOMA;
        const voces = window.speechSynthesis.getVoices?.() ?? [];
        frase.voice = voces.find((v) => v.lang === IDIOMA) ?? voces.find((v) => v.lang.startsWith('es')) ?? null;
        const fin = () => {
            if (turno !== turnoDeLectura.current) return;
            leyendo.current = false;
            setHablando(false);
            alTerminar?.();
        };
        frase.onend = fin;
        frase.onerror = fin;
        leyendo.current = true;
        setHablando(!!alTerminar);
        window.speechSynthesis.speak(frase);
    }, []);

    const escucharTurno = useCallback(() => {
        const Reconocedor = constructor();
        if (!Reconocedor || !activa.current) return;
        const r = new Reconocedor();
        let dicho = '';
        let falla = false;
        r.lang = IDIOMA;
        r.interimResults = true;
        r.continuous = false;
        r.onresult = (evento) => {
            dicho = Array.from(evento.results).map((res) => res[0].transcript).join('');
            alTranscribir.current(dicho);
        };
        r.onerror = (evento) => {
            if (evento.error !== 'no-speech') {
                falla = true;
                setError(evento.error === 'not-allowed'
                    ? 'El navegador no tiene permiso para usar el micrófono.'
                    : 'No pude escucharle; intente de nuevo.');
            }
            console.warn('Reconocimiento de voz:', evento.error);
        };
        r.onend = () => {
            setEscuchando(false);
            if (!activa.current) return;
            if (falla) return terminar();
            if (!dicho.trim()) {
                silencios.current++;
                return silencios.current >= SILENCIOS_MAXIMOS ? terminar() : turno.current();
            }
            silencios.current = 0;
            void responder(dicho);
        };
        const responder = async (texto: string) => {
            const respuesta = await alConversar.current?.(texto);
            if (!activa.current) return;
            if (!respuesta) {
                setError('No pude responderle; intente de nuevo.');
                return terminar();
            }
            hablar(respuesta, () => turno.current());
        };
        reconocimiento.current = r;
        setEscuchando(true);
        r.start();
    }, [hablar, terminar]);
    useEffect(() => {
        turno.current = escucharTurno;
    }, [escucharTurno]);

    const escuchar = useCallback(() => {
        const Reconocedor = constructor();
        if (!Reconocedor) return;
        const r = new Reconocedor();
        r.lang = IDIOMA;
        r.interimResults = true;
        r.continuous = false;
        r.onresult = (evento) => {
            const texto = Array.from(evento.results).map((res) => res[0].transcript).join('');
            alTranscribir.current(texto);
        };
        r.onerror = (evento) => {
            setError(evento.error === 'not-allowed'
                ? 'El navegador no tiene permiso para usar el micrófono.'
                : 'No pude escucharle; intente de nuevo.');
            console.warn('Reconocimiento de voz:', evento.error);
        };
        r.onend = () => setEscuchando(false);
        reconocimiento.current = r;
        setError(null);
        setEscuchando(true);
        r.start();
    }, []);

    const conversar = useCallback(() => {
        setError(null);
        activa.current = true;
        silencios.current = 0;
        setConversando(true);
        escucharTurno();
    }, [escucharTurno]);

    const interrumpir = useCallback(() => {
        cancelarLectura();
        escucharTurno();
    }, [cancelarLectura, escucharTurno]);

    const cerrarError = useCallback(() => setError(null), []);

    useEffect(() => terminar, [terminar]);

    return { soportado, escuchando, conversando, hablando, error, escuchar, detener, hablar, conversar, terminar, interrumpir, cerrarError };
}
