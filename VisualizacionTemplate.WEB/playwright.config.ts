import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const RAIZ = resolve(import.meta.dirname, '..');
const API = resolve(RAIZ, readdirSync(RAIZ).find((n) => n.endsWith('.API')) ?? '');
const PYTHON = [resolve(API, '.venv/Scripts/python.exe'), resolve(API, '.venv/bin/python')].find(existsSync) ?? 'python';

const bloqueRoles = readFileSync(resolve(import.meta.dirname, 'src/auth/roles.ts'), 'utf8').match(/ROLES\s*=\s*\{([\s\S]*?)\}/)?.[1] ?? '';
const CLAIMS = Object.fromEntries([...bloqueRoles.matchAll(/(\w+)\s*:\s*'([^']+)'/g)].map((m) => [m[1].toLowerCase(), m[2]]));
const ROL = process.env.E2E_ROL?.toLowerCase() ?? '';
if (ROL && !CLAIMS[ROL]) throw new Error(`E2E_ROL=${ROL} no está en ROLES de src/auth/roles.ts.`);
const ROLES = ROL ? CLAIMS[ROL] : '';
const PUERTO_API = process.env.E2E_API_PORT ?? '8001';
// El corte de los reales y la base sintética son globales y los chats son del único usuario simulado: sus pruebas corren después de las demás.
const COMPARTIDO = ['**/configuracion.spec.ts', '**/chats.spec.ts', '**/sin-jerarquia.spec.ts'];
const POR_ROL = '**/*.rol-*.spec.ts';
const navegador = devices['Desktop Chrome'];
const PUERTO_LLM = process.env.E2E_LLM_PORT ?? '8099';

// Los workers vuelven a cargar este archivo: la variable evita sembrar los datos más de una vez por corrida.
if (!process.env.E2E_ENTORNO_API) {
  const r = spawnSync(PYTHON, [resolve(RAIZ, 'scripts/entorno_demo.py'), resolve(RAIZ, 'temp/e2e')], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  if (r.status !== 0) throw new Error('scripts/entorno_demo.py falló: no hay datos sintéticos para el E2E.');
  process.env.E2E_ENTORNO_API = r.stdout.trim().split('\n').pop();
}
const ENTORNO_API = JSON.parse(process.env.E2E_ENTORNO_API ?? '{}') as Record<string, string>;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  use: { baseURL: 'http://localhost:4200' },
  projects: ROL
    ? [{ name: 'chromium', testMatch: `**/*.rol-${ROL}.spec.ts`, use: { ...navegador } }]
    : [
      { name: 'chromium', testIgnore: [POR_ROL, ...COMPARTIDO], use: { ...navegador } },
      { name: 'compartido', testMatch: COMPARTIDO, dependencies: ['chromium'], use: { ...navegador } },
    ],
  webServer: [
    {
      command: `node tests/e2e/llm-falso.mjs ${PUERTO_LLM}`,
      url: `http://127.0.0.1:${PUERTO_LLM}`,
      reuseExistingServer: false,
    },
    {
      command: `"${PYTHON}" -m uvicorn main:app --port ${PUERTO_API}`,
      cwd: API,
      url: `http://127.0.0.1:${PUERTO_API}/health`,
      env: {
        ...ENTORNO_API, BE_AUTH_DISABLED: 'true', BE_AUTH_DISABLED_ROLES: ROLES,
        BE_LLM_API_KEY: 'LLAVE_FALSA_SOLO_E2E', BE_LLM_BASE_URL: `http://127.0.0.1:${PUERTO_LLM}`,
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      command: 'npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 4200 --strictPort',
      url: 'http://localhost:4200',
      env: { VITE_AUTH_DISABLED: 'true', VITE_AUTH_DISABLED_ROLES: ROLES, VITE_API_BASE_URL: '', VITE_API_PORT: PUERTO_API },
      reuseExistingServer: false,
      timeout: 300_000,
    },
  ],
});
