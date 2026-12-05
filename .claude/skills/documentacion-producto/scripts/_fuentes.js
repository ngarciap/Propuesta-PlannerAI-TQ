'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const U = require('./_comun');

const MARCOS_FRONT = [['@angular/core', 'Angular'], ['next', 'Next.js'], ['react', 'React'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['solid-js', 'Solid']];
const MOTORES = [['pyodbc', 'SQL Server'], ['pymssql', 'SQL Server'], ['aioodbc', 'SQL Server'], ['psycopg', 'PostgreSQL'], ['psycopg2', 'PostgreSQL'], ['psycopg2-binary', 'PostgreSQL'],
  ['asyncpg', 'PostgreSQL'], ['pymysql', 'MySQL'], ['mysqlclient', 'MySQL'], ['oracledb', 'Oracle'], ['pymongo', 'MongoDB'], ['redis', 'Redis']];
const ORMS = [['sqlalchemy', 'SQLAlchemy'], ['sqlmodel', 'SQLModel'], ['tortoise-orm', 'Tortoise ORM'], ['peewee', 'Peewee']];
const LIBS = {
  'Autenticación': ['python-jose', 'pyjwt', 'authlib', 'oidc-client-ts', 'react-oidc-context', '@azure/msal-browser', '@azure/msal-react', 'keycloak-js'],
  'Validación': ['pydantic', 'pydantic-settings', 'zod', 'yup'],
  'Seguridad HTTP': ['slowapi'],
  'Servidor': ['uvicorn', 'gunicorn'],
  'Migraciones': ['alembic'],
  'Tareas programadas y colas': ['apscheduler', 'celery', 'rq'],
  'Cliente HTTP': ['httpx', 'requests', 'aiohttp', 'axios', 'ky'],
  'Datos y archivos': ['pandas', 'pyarrow', 'polars', 'openpyxl', 'python-multipart', 'python-pptx', 'xlsxwriter', 'exceljs', 'xlsx'],
  'Interfaz': ['tailwindcss', '@mui/material', 'antd', 'bootstrap', '@chakra-ui/react', 'lucide-react'],
  'Estado y datos en cliente': ['@reduxjs/toolkit', 'redux', 'zustand', '@tanstack/react-query', 'swr'],
  'Enrutamiento': ['react-router-dom', 'react-router', '@tanstack/react-router'],
  'Gráficos y diagramas': ['echarts', 'echarts-for-react', 'recharts', 'chart.js', 'd3', 'apexcharts'],
  'Pruebas': ['pytest', 'pytest-cov', 'vitest', '@playwright/test', '@testing-library/react'],
  'Construcción': ['vite', 'typescript', 'esbuild'],
};

const mayor = v => { const m = String(v || '').match(/(\d+)(?:\.(\d+))?/); return m ? (m[1] === '0' && m[2] ? '0.' + m[2] : m[1]) : ''; };

function git(repo) {
  const g = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }).trim(); } catch (e) { return ''; } };
  let remoto = g('remote', 'get-url', 'origin');
  if (!remoto) { const cfg = U.leer(path.join(repo, '.git', 'config')); const m = cfg.match(/\[remote "origin"\][^[]*?url\s*=\s*(\S+)/); if (m) remoto = m[1]; }
  let https = '';
  if (remoto) {
    https = remoto.trim();
    const ssh = https.match(/^(?:ssh:\/\/)?git@([^:/]+)[:/](.+?)(?:\.git)?$/);
    if (ssh) {
      const host = ssh[1], ruta = ssh[2];
      if (/ssh\.dev\.azure\.com$/.test(host)) { const p = ruta.replace(/^v3\//, '').split('/'); https = 'https://dev.azure.com/' + p[0] + '/' + p[1] + '/_git/' + p[2]; }
      else if (/vs-ssh\.visualstudio\.com$/.test(host)) { const p = ruta.replace(/^v3\//, '').split('/'); https = 'https://' + p[0] + '.visualstudio.com/' + p[1] + '/_git/' + p[2]; }
      else https = 'https://' + host + '/' + ruta;
    }
    https = https.replace(/^(https?:\/\/)[^/@]+@/, '$1').replace(/\.git$/, '');
    if (!/^https?:\/\//.test(https)) https = '';
  }
  const rama = g('branch', '--show-current');
  const ult = g('log', '-1', '--format=%h|%cs');
  return { remoto: https, rama, commit: ult ? { hash: ult.split('|')[0], fecha: ult.split('|')[1] } : null };
}

function requisitos(dir) {
  const deps = {}; const vistos = new Set();
  const leer = archivo => {
    if (vistos.has(archivo) || !U.existe(archivo)) return; vistos.add(archivo);
    for (const l of U.leer(archivo).split(/\r?\n/)) {
      const inc = l.match(/^\s*-r\s+(\S+)/); if (inc) { leer(path.join(path.dirname(archivo), inc[1])); continue; }
      const m = l.replace(/#.*$/, '').trim().match(/^([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?\s*([=<>!~]=?\s*[\w.*]+)?/);
      if (m && !(m[1].toLowerCase() in deps)) deps[m[1].toLowerCase()] = (m[2] || '').replace(/\s+/g, '');
    }
  };
  for (const n of ['requirements.in', 'requirements.txt', 'requirements-dev.in', 'requirements-dev.txt']) leer(path.join(dir, n));
  return deps;
}

function descubrir(repo, ajustes = {}) {
  const R = ajustes.raices || {};
  const back = [], front = [], manifiestos = [];
  for (const p of U.recorrer(repo, n => /^requirements(-dev)?\.(in|txt)$/.test(n), { profundidad: 3 })) {
    const dir = path.dirname(p); const relDir = U.rel(repo, dir) || '.';
    manifiestos.push(U.rel(repo, p));
    if (back.some(b => b.ruta === relDir) || !U.existe(path.join(dir, 'main.py'))) continue;
    const d = requisitos(dir); if (!('fastapi' in d)) continue;
    back.push({ marco: 'FastAPI', version: mayor(d.fastapi), ruta: relDir, src: relDir, nombre: path.basename(dir), deps: d });
  }
  for (const p of U.recorrer(repo, n => n === 'package.json', { profundidad: 4 })) {
    const pkg = U.leerJson(p, {}); const d = Object.assign({}, pkg.dependencies || {}, pkg.devDependencies || {}); const dir = path.dirname(p);
    manifiestos.push(U.rel(repo, p));
    const mf = MARCOS_FRONT.find(([k]) => d[k]); if (!mf) continue;
    const src = U.esDir(path.join(dir, 'src')) ? path.join(dir, 'src') : dir;
    front.push({ marco: mf[1], version: mayor(d[mf[0]]), ruta: U.rel(repo, dir) || '.', src: U.rel(repo, src) || '.', nombre: pkg.name || path.basename(dir), deps: d });
  }
  const sel = (lista, rutas) => (rutas && rutas.length ? lista.filter(x => rutas.includes(x.ruta)) : lista);
  const backend = sel(back, R.backend), frontend = sel(front, R.frontend);

  const docs = U.recorrer(repo, (n, p) => /\.md$/i.test(n) && /(^|[\\/])(docs?|documentaci[oó]n|documentation|wiki|recursos)[\\/]/i.test(U.rel(repo, p)), { profundidad: 6, max: 400 })
    .map(p => U.rel(repo, p)).slice(0, 120);
  const raizMd = fs.readdirSync(repo).filter(n => /\.md$/i.test(n));

  const despliegue = U.recorrer(repo, (n, p) => /^(Dockerfile.*|docker-compose.*\.ya?ml|compose\.ya?ml|azure-pipelines.*\.ya?ml|\.gitlab-ci\.yml|Jenkinsfile|Chart\.yaml|.*\.bicep|.*\.tf|azuredeploy.*\.json|web\.config|Procfile|app\.yaml)$/i.test(n)
    || (/\.ya?ml$/i.test(n) && /(^|[\\/])(\.github[\\/]workflows|ci|cd|pipelines?|k8s|kubernetes|helm|deploy|infra|iac)[\\/]/i.test(U.rel(repo, p))), { profundidad: 6, ocultas: true, max: 200 })
    .map(p => U.rel(repo, p)).filter(p => !/(^|\/)\.git\//.test(p));

  const migDirs = R.migraciones && R.migraciones.length ? R.migraciones.map(d => path.join(repo, d)) : backend.map(b => path.join(repo, b.ruta, 'database', 'migrations', 'versions')).filter(U.esDir);
  const migraciones = [];
  for (const d of migDirs) for (const p of U.recorrer(d, n => /\.py$/.test(n) && n !== '__init__.py', { profundidad: 1 })) migraciones.push(U.rel(repo, p));
  migraciones.sort();

  const entorno = new Set();
  for (const p of U.recorrer(repo, n => /^\.env\.(example|sample|template|ejemplo)$/i.test(n), { profundidad: 4, ocultas: true })) {
    for (const l of U.leer(p).split(/\r?\n/)) { const m = l.match(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]+)\s*=/); if (m) entorno.add(m[1]); }
  }

  const stack = { backend: [], frontend: [], datos: [], orm: [], librerias: {} };
  for (const b of backend) { stack.backend.push('FastAPI' + (b.version ? ' ' + b.version : ''), 'Python'); if (b.deps.pydantic !== undefined) stack.backend.push('Pydantic' + (mayor(b.deps.pydantic) ? ' ' + mayor(b.deps.pydantic) : '')); }
  for (const f of frontend) { stack.frontend.push(f.marco + (f.version ? ' ' + f.version : '')); if (f.deps.vite) stack.frontend.push('Vite ' + mayor(f.deps.vite)); if (f.deps.typescript) stack.frontend.push('TypeScript'); }
  const pip = Object.assign({}, ...backend.map(b => b.deps)); const npm = Object.assign({}, ...frontend.map(f => f.deps));
  for (const [k, n] of MOTORES) if (k in pip && !stack.datos.includes(n)) stack.datos.push(n);
  for (const [k, n] of ORMS) if (k in pip) stack.orm.push(n + (mayor(pip[k]) ? ' ' + mayor(pip[k]) : ''));
  for (const [cat, lista] of Object.entries(LIBS)) { const hay = lista.filter(k => k in pip || k in npm); if (hay.length) stack.librerias[cat] = hay; }
  stack.backend = [...new Set(stack.backend)]; stack.frontend = [...new Set(stack.frontend)];

  const nombreProyecto = (ajustes.proyecto && ajustes.proyecto.nombre) || path.basename(repo);
  return {
    proyecto: { nombre: nombreProyecto }, git: git(repo),
    backend: backend.map(b => ({ ruta: b.ruta, src: b.src, marco: b.marco, version: b.version, nombre: b.nombre })),
    frontend: frontend.map(f => ({ ruta: f.ruta, src: f.src, marco: f.marco, version: f.version, nombre: f.nombre, libs: Object.keys(f.deps) })),
    backendLibs: Object.keys(pip),
    docs, raizMd, despliegue, manifiestos,
    migraciones: { carpetas: migDirs.map(d => U.rel(repo, d)), archivos: migraciones, herramienta: 'alembic' in pip ? 'Alembic' : '' }, entorno: [...entorno].sort(), stack,
  };
}

module.exports = { descubrir };
