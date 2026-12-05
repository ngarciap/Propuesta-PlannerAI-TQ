#!/usr/bin/env node
/**
 * Graba las escenas de un guion con Playwright, rol por rol, sobre datos sintéticos. Desde la raíz del repositorio:
 *
 *   node .claude/skills/generacion-video-explicativo/scripts/grabar.mjs <guion.json> [--trabajo temp/videos]
 *
 * Requiere <trabajo>/<video>/voz.json (voz.py): cada escena dura lo que su voz más un respiro. Deja los cuadros en
 * <trabajo>/<video>/cuadros y la línea de tiempo en <trabajo>/<video>/linea.json, que lee ensamblar.py.
 */
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ASSETS = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const VIEWPORT = { width: 1920, height: 1080 };
const VOZ_EN_S = 0.5;
const COLA_S = 1.0;
const ZOOM_MAX = 1.5;
const NARANJA = '#E98300';

const args = process.argv.slice(2);
const rutaGuion = args.find((a) => a.endsWith('.json'));
const i = args.indexOf('--trabajo');
const trabajo = resolve(i >= 0 ? args[i + 1] : join('temp', 'videos'));
const WEB = readdirSync('.').find((n) => n.endsWith('.WEB'));
if (!rutaGuion || !WEB) {
    console.error('Uso (desde la raíz del repositorio): node <skill>/scripts/grabar.mjs <guion.json> [--trabajo temp/videos]');
    process.exit(2);
}
const app = await import(pathToFileURL(resolve(WEB, 'scripts', 'app-por-rol.mjs')).href);

const guion = JSON.parse(readFileSync(rutaGuion, 'utf8'));
const dirVideo = join(trabajo, guion.video);
const voz = JSON.parse(readFileSync(join(dirVideo, 'voz.json'), 'utf8'));
const dirCuadros = join(dirVideo, 'cuadros');
rmSync(dirCuadros, { recursive: true, force: true });
mkdirSync(dirCuadros, { recursive: true });

const dataUrl = (f) => `data:image/png;base64,${readFileSync(join(ASSETS, f)).toString('base64')}`;
const LOGO = dataUrl('logo-tq.png');
const LOGO_BLANCO = dataUrl('logo-tq-blanco.png');
const PLANTILLA = readFileSync(join(ASSETS, 'telon.html'), 'utf8');
const escapar = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let n = 0;
async function grabar(page, segundos, escena) {
    const cdp = await page.context().newCDPSession(page);
    const cuadros = [];
    cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
        const archivo = `${String(n++).padStart(6, '0')}.jpg`;
        writeFileSync(join(dirCuadros, archivo), Buffer.from(data, 'base64'));
        cuadros.push([archivo, Date.now() / 1000]);
        cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VIEWPORT.width, maxHeight: VIEWPORT.height });
    const inicio = Date.now() / 1000;
    let error = null;
    try {
        await escena(inicio);
    } catch (e) {
        error = e.message.split('\n')[0];
    }
    const falta = inicio + segundos - Date.now() / 1000;
    if (falta > 0) await app.pausa(falta * 1000);
    const fin = Date.now() / 1000;
    await cdp.send('Page.stopScreencast');
    await cdp.detach();
    return { inicio, fin, cuadros, error };
}

function capa({ titulo, logo }) {
    let c = document.getElementById('capa-video');
    if (!c) {
        c = document.createElement('div');
        c.id = 'capa-video';
        c.innerHTML = '<img alt=""><span></span>';
        Object.assign(c.style, {
            position: 'fixed', top: '0', left: '0', zIndex: '2147483647', height: '76px', display: 'flex', alignItems: 'center',
            gap: '20px', padding: '0 40px 0 28px', background: '#0046AD', color: '#fff', borderBottomRightRadius: '22px',
            font: '600 26px Verdana, "DejaVu Sans", sans-serif', boxShadow: '0 6px 18px rgba(0,0,0,.18)',
        });
        c.firstChild.style.height = '46px';
        document.body.appendChild(c);
    }
    c.firstChild.src = logo;
    c.lastChild.textContent = titulo;
}

function acercar({ testId, max }) {
    const el = document.querySelector(`[data-testid="${testId}"]`);
    const root = document.getElementById('root') ?? document.body;
    root.style.transform = 'none';
    const r = el.getBoundingClientRect();
    const rr = root.getBoundingClientRect();
    const s = Math.min(max, (0.8 * innerWidth) / r.width, (0.8 * innerHeight) / r.height);
    if (s < 1.08) return false;
    const desplazar = (centro, origen, vista, largo) => Math.min(-origen, Math.max(vista - origen - s * largo, vista / 2 - origen - s * centro));
    const tx = desplazar(r.left + r.width / 2 - rr.left, rr.left, innerWidth, rr.width);
    const ty = desplazar(r.top + r.height / 2 - rr.top, rr.top, innerHeight, rr.height);
    root.style.transformOrigin = '0 0';
    root.style.transition = 'transform 900ms cubic-bezier(.4, 0, .2, 1)';
    root.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    return true;
}

const alejar = () => { (document.getElementById('root') ?? document.body).style.transform = 'translate(0px, 0px) scale(1)'; };

function limpiar() {
    const root = document.getElementById('root') ?? document.body;
    root.style.transition = '';
    root.style.transform = '';
    document.querySelectorAll('[data-video-resalte]').forEach((el) => {
        el.style.outline = '';
        el.style.outlineOffset = '';
        delete el.dataset.videoResalte;
    });
}

async function marcar(page, testId, encendido) {
    await page.locator(app.sel(testId)).first().evaluate((el, { color, encendido }) => {
        el.style.outline = encendido ? `4px solid ${color}` : '';
        el.style.outlineOffset = encendido ? '4px' : '';
        if (encendido) el.dataset.videoResalte = '';
    }, { color: NARANJA, encendido });
}

async function telon(page, e, segundos) {
    const cierre = e.id === 'cierre';
    const html = PLANTILLA.replace('{{CLASE}}', cierre ? 'cierre' : 'intro').replace('{{LOGO}}', cierre ? LOGO_BLANCO : LOGO)
        .replace('{{TITULO}}', escapar(e.titulo)).replace('{{SUBTITULO}}', escapar(e.subtitulo));
    await page.setContent(html);
    await page.evaluate(() => document.fonts.ready);
    return grabar(page, segundos, () => page.evaluate(() => document.body.classList.remove('pausa')));
}

async function pantalla(page, base, e, segundos) {
    const destino = base + (e.ruta ?? '/');
    if (e.recargar || page.url() !== destino) await page.goto(destino);
    await page.locator(app.sel(e.captura ?? 'layout-header')).first().waitFor({ state: 'visible', timeout: 20_000 });
    await app.esperarDatos(page);
    await page.evaluate(capa, { titulo: e.titulo, logo: LOGO_BLANCO });
    if (e.captura) await page.locator(app.sel(e.captura)).first().scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    const acciones = e.acciones ?? [];
    const r = await grabar(page, segundos, async (inicio) => {
        const hasta = (s) => app.pausa(Math.max(0, (inicio + s - Date.now() / 1000) * 1000));
        await app.pausa(600);
        if (e.captura) {
            await marcar(page, e.captura, true);
            if (e.zoom !== false && await page.evaluate(acercar, { testId: e.captura, max: e.zoom_max ?? ZOOM_MAX })) {
                await hasta(Math.max(2.5, segundos * (acciones.length ? 0.35 : 0.55)));
                await page.evaluate(alejar);
                await app.pausa(1000);
            }
        }
        const paso = Math.max(1.2, (inicio + segundos - Date.now() / 1000) / (acciones.length + 1));
        for (const a of acciones) {
            await app.pausa(paso * 500);
            const objetivo = a.clic ?? a.escribir?.[0] ?? a.seleccionar?.[0];
            if (objetivo) await marcar(page, objetivo, true);
            await app.pausa(500);
            await app.ejecutarAccion(page, a);
            await app.esperarDatos(page);
            if (objetivo && objetivo !== e.captura) await marcar(page, objetivo, false);
            await app.pausa(paso * 500);
        }
        if (await page.locator('[data-estado="error"]').count()) throw new Error('la pantalla quedó con data-estado="error"');
    });
    await page.evaluate(limpiar);
    return r;
}

const navegador = await app.lanzarNavegador();
const pagTelon = await (await navegador.newContext({ viewport: VIEWPORT })).newPage();
const entorno = app.prepararDatos(join(dirVideo, 'datos'));
const dirGuion = dirname(resolve(rutaGuion));
let actual = null;
const cerrarActual = async () => {
    await actual?.contexto.close();
    await actual?.servidor.cerrar();
    actual = null;
};
const escenas = [];
try {
    for (const e of guion.escenas) {
        const segundos = VOZ_EN_S + (voz.escenas[e.id]?.duracion ?? 0) + COLA_S;
        let r;
        try {
            if (!voz.escenas[e.id]) throw new Error('sin voz: corra voz.py de nuevo');
            if (e.tipo === 'telon') {
                r = await telon(pagTelon, e, segundos);
            } else {
                if (actual?.clave !== e.rol) {
                    await cerrarActual();
                    console.log(`→ ${e.rol}: aplicación con el rol ${app.ROLES[e.rol]}`);
                    const servidor = await app.levantar(e.rol, { entorno, trabajo });
                    const contexto = await navegador.newContext({ viewport: VIEWPORT, locale: 'es-CO' });
                    actual = { clave: e.rol, servidor, contexto, page: await contexto.newPage() };
                }
                await actual.page.unrouteAll({ behavior: 'ignoreErrors' });
                await app.interceptar(actual.page, e.interceptar, dirGuion);
                r = await pantalla(actual.page, actual.servidor.base, e, segundos);
            }
        } catch (err) {
            r = { inicio: 0, fin: 0, cuadros: [], error: err.message.split('\n')[0] };
        }
        escenas.push({ id: e.id, tipo: e.tipo, rol: e.rol ?? null, cubre: e.cubre ?? [], voz_en: VOZ_EN_S, estado: r.error ? 'error' : 'ok', ...r });
        console.log(`${r.error ? '✗' : '✓'} ${e.id} (${(r.fin - r.inicio).toFixed(1)} s, ${r.cuadros.length} cuadros)${r.error ? `: ${r.error}` : ''}`);
    }
} finally {
    await cerrarActual();
    await navegador.close();
}
writeFileSync(join(dirVideo, 'linea.json'), JSON.stringify({ video: guion.video, escenas }, null, 2) + '\n');
const errores = escenas.filter((e) => e.error).length;
console.log(`\n${escenas.length - errores} escena(s) grabadas en ${dirVideo}; ${errores} con error.`);
process.exit(errores ? 1 : 0);
