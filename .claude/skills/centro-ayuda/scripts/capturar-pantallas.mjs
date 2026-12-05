#!/usr/bin/env node
/**
 * Captura las pantallas del Centro de Ayuda con Playwright, rol por rol, sobre datos sintéticos.
 *
 *   cd <Proyecto>.WEB
 *   node ../.claude/skills/centro-ayuda/scripts/capturar-pantallas.mjs ../temp/centro-ayuda/guion.json
 *
 * Por cada rol del guion levanta su propio backend (BACK_MOCK, puerto 8017) y su propio frontend (build + preview, puerto
 * 4317), con la autenticación desactivada y ese rol simulado (BE_ y VITE_AUTH_DISABLED_ROLES), y los apaga al terminar.
 * El backend lee la base plana que scripts/datos_demo.py deja en temp/centro-ayuda/datos, nunca la del desarrollador.
 * No acepta un servidor externo: así ninguna captura sale de datos reales. El arranque vive en scripts/app-por-rol.mjs.
 *
 * Guion (JSON):
 * {
 *   "salida": "../temp/centro-ayuda/capturas",
 *   "viewport": { "width": 1280, "height": 800 },
 *   "calidad": 70,
 *   "capturas": [
 *     { "id": "pan01-resumen", "rol": "ADMIN", "ruta": "/ventas/tablero",
 *       "esperar": "ventas-resumen",
 *       "acciones": [{ "clic": "ventas-filtro-linea" }, { "escribir": ["id", "texto"] }, { "seleccionar": ["id", "valor"] }, { "subir": ["id", "<Proyecto>.WEB/tests/e2e/datos/archivo.csv"] }, { "esperar": "id" }],
 *       "interceptar": [{ "url": "**\/api/Presupuesto/historial", "json": "respuestas/historial.json" }],
 *       "resaltar": ["ventas-resumen"],
 *       "recorte": "ventas-resumen" }
 *   ]
 * }
 * "rol" es la clave de ROLES en src/auth/roles.ts. Los demás valores son data-testid, salvo "interceptar": responde a esa
 * URL con un ApiResponse sintético (ruta relativa al guion), para pantallas que necesitan base de datos.
 */
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const RESALTE = { outline: '3px solid #E98300', outlineOffset: '3px', transition: 'none' };

const rutaGuion = process.argv[2];
if (!rutaGuion) {
    console.error('Uso (desde el frontend): node ../.claude/skills/centro-ayuda/scripts/capturar-pantallas.mjs <guion.json>');
    process.exit(2);
}
if (!existsSync('package.json') || !existsSync(join('scripts', 'app-por-rol.mjs'))) {
    console.error('Ejecute el script desde la carpeta del frontend (*.WEB).');
    process.exit(2);
}
const { ROLES, sel, prepararDatos, levantar, lanzarNavegador, interceptar, ejecutarAccion, esperarDatos } =
    await import(pathToFileURL(resolve('scripts', 'app-por-rol.mjs')).href);

const guion = JSON.parse(readFileSync(rutaGuion, 'utf8'));
if (guion.url) {
    console.error('El guion no admite "url": el script solo captura contra sus propios servidores con datos sintéticos.');
    process.exit(2);
}
const dirGuion = dirname(resolve(rutaGuion));
const trabajo = resolve('..', 'temp', 'centro-ayuda');
const salida = resolve(guion.salida ?? join(trabajo, 'capturas'));
mkdirSync(salida, { recursive: true });

async function capturar(contexto, base, c) {
    if (!/^[a-z0-9-]+$/.test(c.id ?? '')) throw new Error('id vacío o con caracteres fuera de [a-z0-9-]');
    const page = await contexto.newPage();
    try {
        await interceptar(page, c.interceptar, dirGuion);
        await page.goto(base + (c.ruta ?? '/'));
        await page.locator(sel(c.esperar ?? 'layout-header')).first().waitFor({ state: 'visible', timeout: 20_000 });
        for (const accion of c.acciones ?? []) await ejecutarAccion(page, accion);
        await esperarDatos(page);
        for (const t of c.resaltar ?? []) {
            await page.locator(sel(t)).first().evaluate((el, estilo) => Object.assign(el.style, estilo), RESALTE);
        }
        await page.evaluate(() => document.fonts.ready);
        const opciones = { path: join(salida, `${c.id}.jpg`), type: 'jpeg', quality: guion.calidad ?? 70 };
        if (c.recorte) await page.locator(sel(c.recorte)).first().screenshot(opciones);
        else await page.screenshot(opciones);
    } finally {
        await page.close();
    }
}

const porRol = new Map();
for (const c of guion.capturas ?? []) {
    const clave = c.rol ?? 'ADMIN';
    if (!porRol.has(clave)) porRol.set(clave, []);
    porRol.get(clave).push(c);
}

const errores = [];
let navegador;
try {
    const entorno = prepararDatos(join(trabajo, 'datos'));
    navegador = await lanzarNavegador();
    for (const [clave, capturas] of porRol) {
        if (!ROLES[clave]) {
            capturas.forEach((c) => errores.push(`${c.id}: el rol ${clave} no está en ROLES`));
            continue;
        }
        console.log(`→ ${clave}: backend y frontend con el rol ${ROLES[clave]}`);
        const app = await levantar(clave, { entorno, trabajo });
        const contexto = await navegador.newContext({ viewport: guion.viewport ?? { width: 1280, height: 800 }, locale: 'es-CO' });
        try {
            for (const c of capturas) {
                try {
                    await capturar(contexto, app.base, c);
                    console.log(`✓ ${c.id} (${clave})`);
                } catch (e) {
                    errores.push(`${c.id}: ${e.message.split('\n')[0]}`);
                    console.log(`✗ ${c.id}: ${e.message.split('\n')[0]}`);
                }
            }
        } finally {
            await contexto.close();
            await app.cerrar();
        }
    }
} finally {
    await navegador?.close();
}

const total = (guion.capturas ?? []).length;
console.log(`\n${total - errores.length} captura(s) en ${salida}; ${errores.length} con error.`);
process.exit(errores.length ? 1 : 0);
