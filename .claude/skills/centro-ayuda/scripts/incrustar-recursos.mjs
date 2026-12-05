#!/usr/bin/env node
/**
 * Incrusta el logo de TQ y las capturas en el Centro de Ayuda, para que sea un solo archivo que no carga nada por red.
 *
 *   cd <Proyecto>.WEB
 *   node ../.claude/skills/centro-ayuda/scripts/incrustar-recursos.mjs public/Centro-Ayuda.html ../temp/centro-ayuda/capturas
 *
 * {{LOGO_DATA_URI}} → assets/logo-tq.png del skill; {{IMG:<id>}} → <carpeta>/<id>.jpg (o .png) de capturar-pantallas.mjs.
 * Si falta una imagen falla sin escribir nada.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [ruta, carpeta] = process.argv.slice(2);
if (!ruta || !carpeta) {
    console.error('Uso: node incrustar-recursos.mjs <Centro-Ayuda.html> <carpeta-de-capturas>');
    process.exit(2);
}
const LOGO = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'logo-tq.png');

let html = readFileSync(ruta, 'utf8');
html = html.split('{{LOGO_DATA_URI}}').join('data:image/png;base64,' + readFileSync(LOGO).toString('base64'));

const faltantes = [];
let incrustadas = 0;
html = html.replace(/\{\{IMG:([a-z0-9-]+)\}\}/g, (marcador, id) => {
    for (const [ext, tipo] of [['jpg', 'image/jpeg'], ['png', 'image/png']]) {
        const archivo = join(carpeta, `${id}.${ext}`);
        if (existsSync(archivo)) {
            incrustadas++;
            return `data:${tipo};base64,${readFileSync(archivo).toString('base64')}`;
        }
    }
    faltantes.push(id);
    return marcador;
});

if (faltantes.length) {
    console.error(`Faltan capturas en ${carpeta}: ${[...new Set(faltantes)].join(', ')}. No se escribió nada.`);
    process.exit(1);
}
writeFileSync(ruta, html, 'utf8');
console.log(`${incrustadas} imagen(es) y el logo incrustados en ${ruta} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB).`);
