#!/usr/bin/env node
/**
 * Verifica el Centro de Ayuda antes de entregarlo.
 *
 *   cd <Proyecto>.WEB
 *   node ../.claude/skills/centro-ayuda/scripts/verificar-centro-ayuda.mjs public/Centro-Ayuda.html
 *
 * Bloquea (exit 1):
 *  - JavaScript (<script>, atributos on*, javascript:), recursos por red, marcadores {{…}} sin sustituir, <img> sin data:
 *    o sin alt, enlaces #ancla sin destino, más de 15 MB;
 *  - un rol de ROLES (src/auth/roles.ts) sin su <section class="rol" id="rol-<slug>">;
 *  - pantallas y roles incoherentes: data-roles de cada pantalla frente al índice de cada rol;
 *  - un PAN en desa u operativo de especificaciones.json sin su pantalla, una pantalla sin PAN vigente, o roles distintos
 *    a los del PAN.
 */
import { readFileSync, existsSync, statSync } from 'node:fs';

const [ruta, rutaRoles = 'src/auth/roles.ts', rutaEspec = '../especificaciones/especificaciones.json'] = process.argv.slice(2);
if (!ruta) {
    console.error('Uso: node verificar-centro-ayuda.mjs <Centro-Ayuda.html> [src/auth/roles.ts] [especificaciones.json]');
    process.exit(2);
}
const html = readFileSync(ruta, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
const errores = [];
const avisos = [];

const anclaRol = (rol) => 'rol-' + String(rol).split('.').pop()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

if (/<script\b/i.test(html)) errores.push('Contiene <script>: el manual es solo HTML y CSS.');
const manejadores = html.match(/\son[a-z]+\s*=/gi);
if (manejadores) errores.push(`Contiene atributos de evento (${[...new Set(manejadores.map((m) => m.trim()))].join(', ')}).`);
if (/javascript:/i.test(html)) errores.push('Contiene URLs javascript:.');
if (/\ssrc\s*=\s*["']https?:/i.test(html) || /url\(\s*["']?https?:/i.test(html)) {
    errores.push('Carga recursos por red (src o url() con http): todo va incrustado.');
}
const marcadores = html.match(/\{\{[^}]+\}\}/g);
if (marcadores) errores.push(`Marcadores sin sustituir: ${[...new Set(marcadores)].slice(0, 10).join(', ')}.`);

for (const img of html.match(/<img\b[^>]*>/gi) ?? []) {
    const src = img.match(/\ssrc\s*=\s*"([^"]*)"/i)?.[1] ?? '';
    const alt = img.match(/\salt\s*=\s*"([^"]*)"/i)?.[1] ?? '';
    if (!src.startsWith('data:image/')) errores.push(`Imagen sin incrustar: ${img.slice(0, 80)}…`);
    if (!alt.trim()) errores.push(`Imagen sin texto alternativo: ${img.slice(0, 80)}…`);
}

const ids = new Set([...html.matchAll(/\sid\s*=\s*"([^"]+)"/g)].map((m) => m[1]));
for (const ancla of new Set([...html.matchAll(/href\s*=\s*"#([^"]+)"/g)].map((m) => m[1]))) {
    if (!ids.has(ancla)) errores.push(`El enlace #${ancla} no tiene destino.`);
}

const secciones = [...html.matchAll(/<section\s+class="rol"\s+id="([^"]+)"/g)].map((m) => m[1]);
if (!existsSync(rutaRoles)) {
    avisos.push(`No se encontró ${rutaRoles}: no se verificó la cobertura de roles.`);
} else if (!secciones.length) {
    avisos.push('No hay secciones de rol: es el manual provisional de la plantilla.');
} else {
    const bloque = readFileSync(rutaRoles, 'utf8').match(/export const ROLES\s*=\s*\{([\s\S]*?)\}\s*as const/)?.[1] ?? '';
    for (const rol of [...bloque.matchAll(/:\s*'([^']+)'/g)].map((m) => m[1])) {
        if (!secciones.includes(anclaRol(rol))) errores.push(`El rol ${rol} no tiene su <section class="rol" id="${anclaRol(rol)}">.`);
    }
}

const pantallas = new Map([...html.matchAll(/<article\s+class="pantalla"\s+id="([^"]+)"([^>]*)>/g)].map(([, id, attrs]) => [id, {
    pan: attrs.match(/data-pan="([^"]*)"/)?.[1] ?? '',
    roles: (attrs.match(/data-roles="([^"]*)"/)?.[1] ?? '').split(/\s+/).filter(Boolean),
}]));
for (const [id, p] of pantallas) {
    if (!p.pan) errores.push(`La pantalla #${id} no declara data-pan.`);
    if (!p.roles.length) errores.push(`La pantalla #${id} no declara data-roles.`);
    for (const r of p.roles) if (!secciones.includes(r)) errores.push(`La pantalla #${id} declara el rol ${r}, que no tiene sección.`);
}
for (const [, idRol, cuerpo] of html.matchAll(/<section\s+class="rol"\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)) {
    const enlazadas = [...cuerpo.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]).filter((a) => pantallas.has(a));
    if (!enlazadas.length) avisos.push(`El rol ${idRol} no enlaza ninguna pantalla.`);
    for (const p of enlazadas) if (!pantallas.get(p).roles.includes(idRol)) errores.push(`El índice de ${idRol} enlaza #${p}, que no lo incluye en data-roles.`);
    for (const [p, datos] of pantallas) if (datos.roles.includes(idRol) && !enlazadas.includes(p)) errores.push(`#${p} declara ${idRol}, pero el índice de ese rol no la enlaza.`);
}

if (!existsSync(rutaEspec)) {
    avisos.push(`No se encontró ${rutaEspec}: corra scripts/validar_especificaciones.py para cruzar el manual con los PAN.`);
} else {
    const vigentes = new Map(JSON.parse(readFileSync(rutaEspec, 'utf8')).pantallas
        .filter((p) => ['desa', 'operativo'].includes(p.estado))
        .map((p) => [p.id, p]));
    const documentadas = new Map([...pantallas.values()].map((p) => [p.pan, p]));
    for (const [id, pan] of vigentes) {
        const p = documentadas.get(id);
        if (!p) { errores.push(`${id} (${pan.estado}) no tiene su pantalla en el manual.`); continue; }
        const esperados = (pan.roles ?? []).map(anclaRol).sort().join(' ');
        if ([...p.roles].sort().join(' ') !== esperados) errores.push(`${id}: data-roles «${p.roles.join(' ')}» y los roles del PAN «${esperados}» no coinciden.`);
    }
    for (const id of documentadas.keys()) if (id && !vigentes.has(id)) errores.push(`El manual documenta ${id}, que no está en desa ni en operativo.`);
}

const mb = statSync(ruta).size / 1024 / 1024;
if (mb > 15) errores.push(`Pesa ${mb.toFixed(1)} MB (máximo 15): baje la calidad JPEG o recorte las capturas.`);
else if (mb > 8) avisos.push(`Pesa ${mb.toFixed(1)} MB: considere recortar capturas o bajar la calidad.`);

for (const a of avisos) console.log(`⚠ ${a}`);
for (const e of errores) console.log(`✗ ${e}`);
console.log(errores.length
    ? `\n${errores.length} error(es): corrija antes de entregar.`
    : `\n✓ Centro de Ayuda válido (${secciones.length} rol(es), ${pantallas.size} pantalla(s), ${mb.toFixed(2)} MB).`);
process.exit(errores.length ? 1 : 0);
