import { describe, expect, it } from 'vitest';
import { fotogramas, INFORMES, PLANEAR } from './muneco';

describe('fotogramas', () => {
    it('cada parte conserva su último valor en las poses que no la nombran', () => {
        const kf = fotogramas([
            { en: 0, partes: { brazo: { transform: 'rotate(0deg)' }, gafas: { opacity: 0 } } },
            { en: 0.5, partes: { brazo: { transform: 'rotate(90deg)' } } },
            { en: 1, partes: { gafas: { opacity: 1 } } },
        ]);

        expect(kf.brazo.map(k => [k.offset, k.transform])).toEqual([[0, 'rotate(0deg)'], [0.5, 'rotate(90deg)'], [1, 'rotate(90deg)']]);
        expect(kf.gafas.map(k => k.opacity)).toEqual([0, 0, 1]);
    });

    it('el easing de una pose queda en el fotograma anterior, que es donde WAAPI lo aplica', () => {
        const kf = fotogramas([
            { en: 0, partes: { brazo: { transform: 'rotate(0deg)' } } },
            { en: 1, easing: 'linear', partes: { brazo: { transform: 'rotate(90deg)' } } },
        ]);

        expect(kf.brazo[0].easing).toBe('linear');
        expect(kf.brazo[1].easing).toBeUndefined();
    });

    it.each([['Planear', PLANEAR], ['Informes', INFORMES]])('%s define todas sus partes en el reposo y termina en 1', (_, secuencia) => {
        const kf = fotogramas(secuencia.poses);
        const reposo = Object.keys(secuencia.poses[0].partes);

        expect(Object.keys(kf).sort()).toEqual(reposo.sort());
        for (const lista of Object.values(kf)) {
            expect(lista.map(k => k.offset)).toEqual(secuencia.poses.map(p => p.en));
        }
        expect(secuencia.poses.at(-1)!.en).toBe(1);
    });
});
