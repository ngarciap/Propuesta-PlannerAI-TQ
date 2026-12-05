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

export function useVoz(onTranscripcion: (texto: string) => void) {
    const soportado = constructor() !== undefined;
    const [escuchando, setEscuchando] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const reconocimiento = useRef<Reconocimiento | null>(null);
    const alTranscribir = useRef(onTranscripcion);
    useEffect(() => {
        alTranscribir.current = onTranscripcion;
    });

    const detener = useCallback(() => reconocimiento.current?.stop(), []);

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

    useEffect(() => () => reconocimiento.current?.stop(), []);

    const hablar = useCallback((texto: string) => {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const frase = new SpeechSynthesisUtterance(texto);
        frase.lang = IDIOMA;
        window.speechSynthesis.speak(frase);
    }, []);

    return { soportado, escuchando, error, escuchar, detener, hablar };
}
