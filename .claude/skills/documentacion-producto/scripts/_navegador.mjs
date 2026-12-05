import { existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function salir(msg) {
    console.error(`ERROR: ${msg}`);
    process.exit(2);
}

function carpetaWeb() {
    for (let d = dirname(fileURLToPath(import.meta.url)); ; d = dirname(d)) {
        const web = readdirSync(d, { withFileTypes: true }).find((e) => e.isDirectory() && e.name.endsWith('.WEB'));
        if (web) return join(d, web.name);
        if (dirname(d) === d) return null;
    }
}

export function cargarChromium() {
    const web = carpetaWeb();
    const ayuda = 'Ejecuta `npm install` en la carpeta *.WEB del repositorio y luego `npx playwright install chromium`.';
    if (!web || !existsSync(join(web, 'package.json'))) salir(`No se encontró la carpeta *.WEB del repositorio. ${ayuda}`);
    try {
        return createRequire(join(web, 'package.json'))('@playwright/test').chromium;
    } catch {
        return salir(`Falta Playwright de Node en ${web}. ${ayuda}`);
    }
}

export async function lanzar(chromium, opciones = {}) {
    const forzado = process.env.NAVEGADOR;
    const canales = forzado ? [{ channel: forzado }] : [{}, { channel: 'msedge' }, { channel: 'chrome' }];
    const errores = [];
    for (const canal of canales) {
        try {
            return await chromium.launch({ headless: true, ...opciones, ...canal });
        } catch (e) {
            errores.push(`${canal.channel ?? 'chromium'}: ${String(e.message).split('\n')[0].slice(0, 120)}`);
        }
    }
    return salir(`No se pudo abrir ningún navegador:\n  ${errores.join('\n  ')}\n  Ejecuta \`npx playwright install chromium\` en la carpeta *.WEB, o instala Edge o Chrome.`);
}
