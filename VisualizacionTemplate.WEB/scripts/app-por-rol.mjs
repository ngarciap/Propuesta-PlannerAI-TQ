// Levanta la aplicación con un rol simulado sobre datos sintéticos, para los scripts que la capturan o la graban
// (centro-ayuda y generacion-video-explicativo). Nunca usa los servidores de desarrollo ni sus datos: el Parquet va en la carpeta de
// trabajo y la base SQL Server es la de pruebas de scripts/entorno_demo.py.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

const WEB = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const RAIZ = resolve(WEB, '..');
const requerir = createRequire(join(WEB, 'package.json'));
const VITE = join(dirname(requerir.resolve('vite/package.json')), 'bin', 'vite.js');
const API = resolve(RAIZ, readdirSync(RAIZ).find((n) => n.endsWith('.API')) ?? '');
const PYTHON = [join(API, '.venv', 'Scripts', 'python.exe'), join(API, '.venv', 'bin', 'python')].find(existsSync) ?? 'python';

const bloqueRoles = readFileSync(join(WEB, 'src', 'auth', 'roles.ts'), 'utf8').match(/export const ROLES\s*=\s*\{([\s\S]*?)\}\s*as const/)?.[1] ?? '';
export const ROLES = Object.fromEntries([...bloqueRoles.matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map((m) => [m[1], m[2]]));

export const sel = (testId) => `[data-testid="${testId}"]`;
export const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

export function lanzarNavegador() {
    return requerir('@playwright/test').chromium.launch();
}

async function escucha(url) {
    try {
        await fetch(url);
        return true;
    } catch {
        return false;
    }
}

async function esperarRespuesta(url, segundos = 120) {
    const limite = Date.now() + segundos * 1000;
    while (Date.now() < limite) {
        try {
            if ((await fetch(url)).ok) return;
        } catch { /* aún no responde */ }
        await pausa(1000);
    }
    throw new Error(`${url} no respondió en ${segundos} s.`);
}

async function esperarLibre(puerto) {
    for (let i = 0; i < 30 && await escucha(`http://localhost:${puerto}`); i++) await pausa(500);
}

export function prepararDatos(dir, { resembrar = false } = {}) {
    const args = [join(RAIZ, 'scripts', 'entorno_demo.py'), resolve(dir), ...(resembrar ? ['--resembrar'] : [])];
    const r = spawnSync(PYTHON, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
    if (r.status !== 0) throw new Error('scripts/entorno_demo.py falló.');
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

export async function levantar(clave, { entorno, trabajo, puertoApi = 8017, puertoWeb = 4317 }) {
    const rol = ROLES[clave];
    if (!rol) throw new Error(`El rol ${clave} no está en ROLES de src/auth/roles.ts.`);
    const base = `http://localhost:${puertoWeb}`;
    for (const puerto of [puertoApi, puertoWeb]) {
        if (await escucha(`http://localhost:${puerto}`)) throw new Error(`El puerto ${puerto} está ocupado: libérelo y vuelva a intentar.`);
    }
    const procesos = [spawn(PYTHON, ['-m', 'uvicorn', 'main:app', '--port', String(puertoApi)], {
        cwd: API,
        stdio: 'ignore',
        env: {
            ...process.env, ...entorno, BE_AUTH_DISABLED: 'true', BE_AUTH_DISABLED_ROLES: rol, BE_CORS_ORIGIN: base,
        },
    })];
    const cerrar = async () => {
        procesos.forEach((p) => p.kill());
        await esperarLibre(puertoApi);
        await esperarLibre(puertoWeb);
    };
    const envWeb = { ...process.env, VITE_AUTH_DISABLED: 'true', VITE_AUTH_DISABLED_ROLES: rol, VITE_API_BASE_URL: `http://localhost:${puertoApi}` };
    const dist = join(resolve(trabajo), `dist-${clave.toLowerCase()}`);
    try {
        const build = spawnSync(process.execPath, [VITE, 'build', '--outDir', dist, '--emptyOutDir', '--logLevel', 'error'], { cwd: WEB, env: envWeb, stdio: 'inherit' });
        if (build.status !== 0) throw new Error('vite build falló.');
        procesos.push(spawn(process.execPath, [VITE, 'preview', '--outDir', dist, '--port', String(puertoWeb), '--strictPort'], { cwd: WEB, env: envWeb, stdio: 'ignore' }));
        await esperarRespuesta(`http://localhost:${puertoApi}/health`);
        await esperarRespuesta(base);
        return { base, rol, cerrar };
    } catch (e) {
        await cerrar();
        throw e;
    }
}

export async function interceptar(page, reglas, dirBase) {
    for (const i of reglas ?? []) {
        const cuerpo = JSON.parse(readFileSync(resolve(dirBase, i.json), 'utf8'));
        await page.route(i.url, (ruta) => ruta.fulfill({ json: cuerpo }));
    }
}

export async function ejecutarAccion(page, accion) {
    if (accion.clic) await page.locator(sel(accion.clic)).first().click();
    else if (accion.escribir) await page.locator(sel(accion.escribir[0])).first().fill(String(accion.escribir[1]));
    else if (accion.seleccionar) await page.locator(sel(accion.seleccionar[0])).first().selectOption(String(accion.seleccionar[1]));
    else if (accion.subir) await page.locator(sel(accion.subir[0])).first().setInputFiles(resolve(RAIZ, accion.subir[1]));
    else if (accion.esperar) await page.locator(sel(accion.esperar)).first().waitFor({ state: 'visible', timeout: 15_000 });
    else throw new Error(`Acción desconocida: ${JSON.stringify(accion)}`);
}

export async function esperarDatos(page, timeout = 20_000) {
    await page.waitForFunction(() => !document.querySelector('[data-estado="cargando"], [aria-busy="true"]'), null, { timeout });
}
