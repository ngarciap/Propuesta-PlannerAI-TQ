/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as colores from './colors';

const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf-8');

const tokens = Object.fromEntries(
    [...css.matchAll(/--color-([\w-]+):\s*(#[0-9a-f]{6})/gi)].map(([, nombre, valor]) => [nombre, valor.toUpperCase()]),
);

const constantes = Object.entries(colores as Record<string, unknown>)
    .filter((entrada): entrada is [string, string] => typeof entrada[1] === 'string');

describe('colors', () => {
    it.each(constantes)('%s replica el token de index.css', (nombre, valor) => {
        const token = nombre.toLowerCase().replaceAll('_', '-');

        expect(tokens[token]).toBe(valor.toUpperCase());
    });

    it('la paleta de gráficas solo usa colores del sistema de diseño', () => {
        const valores = new Set(Object.values(tokens));

        expect(colores.CHART_PALETTE.filter(c => !valores.has(c.toUpperCase()))).toEqual([]);
    });
});
