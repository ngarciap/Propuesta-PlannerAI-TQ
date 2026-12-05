#!/usr/bin/env node
// Dibuja un SVG en PNG con fondo transparente usando el Playwright del frontend del proyecto. Lo usa generar_logo.py.
//
// Uso:  node scripts/rasterizar-svg.mjs <entrada.svg> <salida.png> <ancho_css> <alto_css> <escala>
import { readFileSync, writeFileSync } from 'node:fs';
import { cargarChromium, lanzar, salir } from './_navegador.mjs';

const [entrada, salida, ancho, alto, escala] = process.argv.slice(2);
if (!entrada || !salida || !ancho || !alto) salir('Uso: node rasterizar-svg.mjs <entrada.svg> <salida.png> <ancho> <alto> [escala]');

const width = Number(ancho);
const height = Number(alto);
const navegador = await lanzar(cargarChromium(), { args: ['--hide-scrollbars', '--force-device-scale-factor=1'] });
try {
    const pagina = await navegador.newPage({ viewport: { width, height }, deviceScaleFactor: Math.max(1, Number(escala) || 1) });
    await pagina.setContent(`<!doctype html><html><body style="margin:0;background:transparent;overflow:hidden">${readFileSync(entrada, 'utf8')}</body></html>`);
    await pagina.waitForTimeout(300);
    writeFileSync(salida, await pagina.screenshot({ type: 'png', omitBackground: true, clip: { x: 0, y: 0, width, height } }));
} finally {
    await navegador.close();
}
