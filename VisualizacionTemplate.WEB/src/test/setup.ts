import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

const ANCHO_INICIAL = window.innerWidth;

// jsdom no implementa Web Animations ni matchMedia.
class AnimacionFalsa {
    currentTime: number | null = 0;
    playbackRate = 1;
    playState: AnimationPlayState = 'running';
    readonly opciones: KeyframeAnimationOptions;
    constructor(opciones: KeyframeAnimationOptions) { this.opciones = opciones; }
    play() { this.playState = 'running'; }
    pause() { this.playState = 'paused'; }
    cancel() { this.playState = 'idle'; }
    updatePlaybackRate(tasa: number) { this.playbackRate = tasa; }
}
Element.prototype.animate ??= function (_fotogramas, opciones) {
    return new AnimacionFalsa(opciones as KeyframeAnimationOptions) as unknown as Animation;
};
window.matchMedia ??= (consulta: string) => ({ matches: false, media: consulta }) as MediaQueryList;

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
    document.title = '';
    window.innerWidth = ANCHO_INICIAL;
});
