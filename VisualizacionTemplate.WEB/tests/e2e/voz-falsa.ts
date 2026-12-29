import type { Page } from '@playwright/test';

export async function dictar(page: Page, ...frases: string[]) {
    await page.addInitScript((dictado: string[]) => {
        const w = globalThis as unknown as Record<string, unknown>;
        w.__dictado = dictado;
        w.__leido = '';
        w.SpeechRecognition = w.webkitSpeechRecognition = class {
            onresult: ((e: unknown) => void) | null = null;
            onend: (() => void) | null = null;
            start() {
                setTimeout(() => {
                    const dicho = (w.__dictado as string[]).shift();
                    if (dicho) this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: dicho } }] });
                    this.onend?.();
                }, 50);
            }
            stop() { this.onend?.(); }
        };
        Object.defineProperty(globalThis, 'speechSynthesis', {
            value: {
                speak(f: { text: string; onend: (() => void) | null }) { w.__leido = f.text; setTimeout(() => f.onend?.(), 10); },
                cancel() {}, getVoices: () => [],
            },
        });
    }, frases);
}
