'use strict';
const path = require('path');
const U = require('./_comun');

const EXT_SRC = /\.(ts|tsx|js|jsx|mjs|cjs|vue)$/;
const ES_PRUEBA = /\.(spec|test|e2e-spec|stories)\.(ts|tsx|js|jsx)$|\.d\.ts$/;
const DIR_PRUEBA = /(^|\/)(__tests__|__mocks__|test|tests|e2e|cypress|playwright|fixtures|mocks?)(\/|$)/;
const CONTENEDORES = ['modules', 'features', 'domains', 'modulos', 'pages', 'views', 'screens', 'app'];
const ENVOLTURAS = /(Require|Protected|Private|Guard|Suspense|Layout|Navigate|Boundary|Provider|Fragment|Outlet|Redirect|Route$|Routes$|Lazy|Loader|Wrapper|Shell)/;
const SERVICIO_PY = /^class\s+(\w+(?:Service|Servicio|Repository|Repositorio|Client|Cliente))\b/gm;
const IMPORT_PY = /^\s*(?:from\s+modules\.(\w+)[\w.]*\s+import\s+(\([^)]*\)|[^\n]+)|import\s+modules\.(\w+))/gm;
const CLIENTE_HTTP_PY = /^\s*(?:import|from)\s+(httpx|requests|aiohttp)\b/m;

function cargar(repo, srcRel, ignorar) {
  const base = path.join(repo, srcRel); const files = {};
  for (const p of U.recorrer(base, n => EXT_SRC.test(n) && !ES_PRUEBA.test(n), { ignorar })) {
    const r = U.rel(base, p); if (DIR_PRUEBA.test(r)) continue;
    let src = U.leer(p); if (r.endsWith('.vue')) { const m = src.match(/<script[^>]*>([\s\S]*?)<\/script>/); src = m ? m[1] : ''; }
    files[r] = { rel: r, src, imports: [] };
  }
  return { base, files };
}
function alias(repo, raizRel, srcRel) {
  const out = [];
  for (const n of ['tsconfig.json', 'tsconfig.app.json', 'jsconfig.json']) {
    const cfg = U.leerJsonc(path.join(repo, raizRel, n)); const co = cfg && cfg.compilerOptions; if (!co || !co.paths) continue;
    const baseUrl = path.join(repo, raizRel, co.baseUrl || '.');
    for (const [pat, dest] of Object.entries(co.paths)) {
      const d = (dest || [])[0]; if (!d) continue;
      out.push({ pre: pat.replace(/\*$/, ''), dest: U.rel(path.join(repo, srcRel), path.join(baseUrl, d.replace(/\*$/, ''))) + (d.endsWith('*') ? '/' : '') });
    }
  }
  return out;
}
const RX_IMP = /(?:^|[;\n}])\s*(?:import|export)\s+(type\s+)?([\w$*{}\s,]*?)\s*from\s*['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)|\brequire\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s+['"]([^'"]+)['"]/gm;
function resolverImports(ctx, aliasList) {
  const { files } = ctx;
  const cand = t => [t, t + '.ts', t + '.tsx', t + '.js', t + '.jsx', t + '.vue', t + '/index.ts', t + '/index.tsx', t + '/index.js'].find(x => files[x]);
  for (const f of Object.values(files)) {
    for (const m of f.src.matchAll(RX_IMP)) {
      const spec = m[3] || m[4] || m[5] || m[6]; if (!spec) continue;
      let t = null;
      if (spec.startsWith('.')) t = path.posix.normalize(path.posix.join(path.posix.dirname(f.rel), spec));
      else { const a = aliasList.find(x => spec.startsWith(x.pre)); if (a) t = path.posix.normalize(a.dest + spec.slice(a.pre.length)); }
      const nombres = [];
      if (m[2]) { const cl = m[2]; const d = cl.match(/^\s*([\w$]+)\s*(,|$)/); if (d && d[1] !== 'type') nombres.push(d[1]); const ns = cl.match(/\*\s+as\s+([\w$]+)/); if (ns) nombres.push(ns[1]); const ll = cl.match(/\{([^}]*)\}/); if (ll) ll[1].split(',').map(s => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]).filter(Boolean).forEach(x => nombres.push(x)); }
      const r = t ? cand(t) : null;
      f.imports.push({ spec, a: r, nombres, tipo: !!m[1], paquete: !spec.startsWith('.') && !r ? spec : null });
    }
  }
}

function llamadasApi(src, indice, prefijo) {
  const out = []; const rx = /(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g; let m;
  const pre = new RegExp('^' + (prefijo || 'api') + '/', 'i');
  while ((m = rx.exec(src))) {
    let s = m[2]; if (!s || s.length > 200 || /\s/.test(s.replace(/\$\{[^}]*\}/g, ''))) continue;
    s = s.replace(/^\$\{[^}]*\}/, '').replace(/^https?:\/\/[^/]+/i, '').replace(/^\/+/, '');
    const conApi = pre.test(s); if (conApi) s = s.replace(pre, '');
    const segs = s.split(/[?#]/)[0].split('/').filter(Boolean); if (!segs.length) continue;
    let hit = null; for (let k = Math.min(3, segs.length); k >= 1 && !hit; k--) hit = indice.get(segs.slice(0, k).join('/').toLowerCase());
    if (!hit) continue;
    if (!conApi) {
      const antes = src.slice(Math.max(0, m.index - 90), m.index);
      if (/(path\s*[:=]\s*$|<Route[^>]*$|navigate\([^)]*$|\bto\s*=\s*\{?\s*$|href\s*=\s*\{?\s*$|<Link[^>]*$|redirect|history\.(push|replace)|location)/i.test(antes.slice(-45))) continue;
      if (!/(fetch|axios|\.(get|post|put|patch|delete|request)\s*(<[^>]*>)?\s*\(|super\s*\(|http|api|endpoint|url|resource|repositor|servic|base|client)/i.test(antes)) continue;
    }
    out.push(hit);
  }
  return out;
}

function rutasFrontend(ctx) {
  const rutas = []; const { files } = ctx;
  for (const f of Object.values(files)) {
    const src = f.src; if (!/<Route\b|\bpath\s*:/.test(src)) continue;
    const mapa = {};
    for (const m of src.matchAll(/(?:const|let)\s+(\w+)\s*=\s*(?:React\.)?lazy\(\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]/g)) mapa[m[1]] = m[2];
    for (const i of f.imports) for (const n of i.nombres) if (!mapa[n]) mapa[n] = i.spec;
    const resolver = comp => { const spec = mapa[comp]; let a = null; if (spec) { const im = f.imports.find(x => x.spec === spec && x.a); a = im ? im.a : null; if (!a && spec.startsWith('.')) { const t = path.posix.normalize(path.posix.join(path.posix.dirname(f.rel), spec)); a = [t + '.tsx', t + '.ts', t + '.jsx', t + '.js', t + '.vue', t + '/index.tsx'].find(x => files[x]) || null; } }
      if (!a) a = Object.keys(files).find(k => path.posix.basename(k).replace(/\.\w+$/, '') === comp) || null; return a; };
    if (/<Route\b/.test(src)) {
      const body = src.replace(/\{\/\*[\s\S]*?\*\/\}/g, ''); const pila = []; let i = 0;
      while (i < body.length) {
        if (body.startsWith('</Route>', i)) { pila.pop(); i += 8; continue; }
        if (body.startsWith('<Route', i) && /[\s>/]/.test(body[i + 6] || '')) {
          let j = i + 6, d = 0; while (j < body.length) { const c = body[j]; if (c === '{') d++; else if (c === '}') d--; else if (c === '>' && d === 0) break; j++; }
          const tag = body.slice(i + 6, j); const auto = tag.trimEnd().endsWith('/');
          let plano = ''; { let dd = 0; for (const ch of tag) { if (ch === '{') { dd++; if (dd === 1) plano += '{'; continue; } if (ch === '}') { dd--; if (dd === 0) plano += '}'; continue; } if (dd === 0) plano += ch; else if (dd === 1 && /['"`\w/:.-]/.test(ch)) plano += ch; } }
          const p = (plano.match(/(?:^|\s)path\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*['"`]([^'"`]*)['"`]\s*\})/) || []); const pth = p[1] || p[2] || p[3];
          const el = (tag.match(/(?:element|component|Component)\s*=\s*\{([\s\S]*)\}/) || [, ''])[1];
          const comps = [...el.matchAll(/<([A-Z][\w.]*)/g)].map(x => x[1]).concat((el.match(/^\s*([A-Z]\w*)\s*$/) || []).slice(1));
          const comp = comps.filter(c => !ENVOLTURAS.test(c)).pop() || null;
          const roles = (el.match(/(?:allowedRoles|roles)\s*=\s*\{([^}]*)\}/) || [, ''])[1].replace(/[[\]\s]/g, '');
          const padre = pila.filter(Boolean).join('/');
          if (!auto) pila.push(pth || '');
          if (comp && (pth || /\bindex\b/.test(tag))) {
            const full = pth && pth.startsWith('/') ? pth : '/' + [padre, pth || ''].filter(Boolean).join('/').replace(/\/+/g, '/').replace(/^\//, '');
            rutas.push({ ruta: full.replace(/\/+$/, '') || '/', componente: comp, archivo: resolver(comp), roles, origen: f.rel });
          }
          i = j + 1; continue;
        }
        i++;
      }
    }
    for (const m of src.matchAll(/\bpath\s*:\s*['"`]([^'"`]*)['"`]\s*,?([\s\S]{0,260}?)(?:\}|children)/g)) {
      const rest = m[2]; const e = rest.match(/(?:element|component|Component)\s*:\s*(?:<\s*([A-Z]\w*)|([A-Z]\w*)|\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"])/); if (!e) continue;
      let comp = e[1] || e[2] || null; let archivo = comp ? resolver(comp) : null;
      if (e[3]) { const t = path.posix.normalize(path.posix.join(path.posix.dirname(f.rel), e[3])); archivo = [t, t + '.tsx', t + '.ts', t + '.vue', t + '.jsx'].find(x => files[x]) || null; comp = path.posix.basename(e[3]).replace(/\.\w+$/, ''); }
      if (comp && !ENVOLTURAS.test(comp)) rutas.push({ ruta: m[1].startsWith('/') ? m[1] : '/' + m[1], componente: comp, archivo, roles: '', origen: f.rel });
    }
  }
  const vistos = new Set();
  return rutas.filter(r => { const k = r.ruta + '|' + r.componente; if (vistos.has(k)) return false; vistos.add(k); return true; });
}

const guardsDe = r => [r.sesion ? 'jwt' : '', r.roles.length ? 'rol' : '', r.apikey ? 'apikey' : ''].filter(Boolean);
const sinPrefijo = (ruta, prefijo) => String(ruta).replace(new RegExp('^/' + prefijo + '(?=/|$)'), '');
const basePy = rutas => { const segs = rutas.map(r => r.split('/').filter(Boolean)); const out = []; for (let i = 0; segs.length && segs.every(s => s[i] && s[i] === segs[0][i] && !/^\{/.test(s[i])); i++) out.push(segs[0][i]); return out.join('/'); };

function prefijoComun(rutas) {
  const cnt = {}; for (const r of rutas) { const s = r.ruta.split('/').filter(Boolean)[0]; if (s) cnt[s] = (cnt[s] || 0) + 1; }
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0];
  return top && top[1] * 2 > rutas.length ? top[0] : '';
}

function migracionDe(repo, archivos) {
  const textos = archivos.map(a => [path.basename(a), U.leer(path.join(repo, a))]);
  return nombre => { const rx = new RegExp('create_table\\(\\s*[\'"]' + nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"]'); const hit = textos.find(([, t]) => rx.test(t)); return hit ? hit[0] : null; };
}

function pipelineDe(api, mainPy, rutas) {
  const app = api.app || {}; const pipe = [];
  const mw = app.middlewares || []; const err = [...new Set(app.manejadores_error || [])];
  if (mw.some(m => /SlowAPI|RateLimit/i.test(m))) pipe.push({ titulo: 'Límite de peticiones', lineas: mw.filter(m => /SlowAPI|RateLimit/i.test(m)) });
  if (mw.includes('CORSMiddleware')) pipe.push({ titulo: 'Cabeceras y CORS', lineas: mw.filter(m => /CORS|Header|Security/i.test(m)) });
  const otros = mw.filter(m => !/CORS|SlowAPI|RateLimit|Header|Security/i.test(m)); if (otros.length) pipe.push({ titulo: 'Middleware', lineas: [otros.join(' · ')] });
  const ses = [...new Set(rutas.flatMap(r => r.dependencias_sesion || []))]; if (ses.length) pipe.push({ titulo: 'Autenticación', lineas: [ses.join(' · ')] });
  const rol = [...new Set(rutas.flatMap(r => r.dependencias_rol || []))]; if (rol.length) pipe.push({ titulo: 'Autorización', lineas: [rol.join(' · ')] });
  if (err.includes('RequestValidationError')) pipe.push({ titulo: 'Validación de entrada', lineas: ['Pydantic · RequestValidationError'] });
  const manejadores = err.filter(e => !/^(RequestValidationError|WebSocketRequestValidationError)$/.test(e)); if (manejadores.length) pipe.push({ titulo: 'Manejo de errores', lineas: [manejadores.join(' · ')] });
  const vida = (mainPy.match(/lifespan\s*=\s*(\w+)/) || [])[1];
  if (vida) pipe.push({ titulo: 'Ciclo de vida', lineas: [vida + (/\bmigrar\b|alembic|upgrade\(/i.test(mainPy) ? ' · aplica las migraciones de Alembic al arrancar' : '')] });
  if (app.openapi_url) pipe.push({ titulo: 'Documentación del API', lineas: ['OpenAPI' + (app.docs_url ? ' · ' + app.docs_url : '')] });
  return pipe;
}

function extraerCodigo(repo, fuentes, specs, api, ajustes = {}) {
  const avisos = []; const heuristicas = [];
  const ignorar = (ajustes.ignorar || []).map(s => new RegExp(s));
  const A = Object.assign({ modulos: {}, externos: [], frontend: {}, paginas: {} }, ajustes);
  const back = fuentes.backend[0];
  const out = { backend: null, frontend: null, datos: null, modulos: [], dominios: [], externos: [], conexiones: [], comunes: [], avisos, heuristicas };
  if (!back || !api) avisos.push('No se encontró un backend FastAPI (carpeta con main.py y fastapi en requirements). La arquitectura se arma solo con el frontend y la especificación.');
  const mods = new Map(); const rutasApi = (api && api.rutas) || [];
  const prefijo = prefijoComun(rutasApi.filter(r => r.modulo));
  const crudas = []; const add = (tipo, de, a, item) => { if (!de || !a || de === a) return; crudas.push({ tipo, de, a, item }); };
  const extReg = new Map(); const regExt = (id, nombre, tipo) => { if (!extReg.has(id)) extReg.set(id, { id: 'x:' + id, nombre, tipo }); return 'x:' + id; };
  const endpoint = (r, m) => ({ metodo: m, ruta: r.ruta, publico: r.publico, guards: guardsDe(r), roles: r.roles.join(', '), nombre: r.nombre, operacion: r.operacion });
  const controladores = lista => {
    const porArchivo = new Map(); for (const r of lista) { if (!porArchivo.has(r.archivo)) porArchivo.set(r.archivo, []); porArchivo.get(r.archivo).push(r); }
    return [...porArchivo].map(([archivo, rs]) => ({ clase: path.posix.basename(archivo || 'main.py', '.py'), base: basePy(rs.map(r => sinPrefijo(r.ruta, prefijo))), archivo: back.ruta + '/' + archivo,
      endpoints: rs.flatMap(r => r.metodos.map(m => endpoint(r, m))) }));
  };
  if (back && api) {
    for (const m of api.modulos || []) {
      const dir = path.posix.join(back.ruta, 'modules', m); const archivos = U.recorrer(path.join(repo, dir), n => /\.py$/.test(n));
      const src = archivos.map(p => [U.rel(repo, p), U.leer(p)]);
      mods.set('m:' + m, { id: U.slug(m), dir: 'modules/' + m, carpeta: dir, nombre: U.legible(m), controladores: controladores(rutasApi.filter(r => r.modulo === m)), tareas: [],
        servicios: [...new Set(src.flatMap(([, t]) => [...t.matchAll(SERVICIO_PY)].map(x => x[1])))], src, paginas: [], comunes: new Map(), capacidades: [] });
    }
    heuristicas.push('Módulos = carpetas de ' + back.ruta + '/modules (' + mods.size + '); endpoints, dependencias de seguridad y tablas leídos por introspección de la aplicación FastAPI (extraer_api.py).');
    for (const [k, m] of mods) for (const [rel, t] of m.src) {
      for (const x of t.matchAll(IMPORT_PY)) { const otro = x[1] || x[3]; const nombres = (x[2] || '').replace(/[()\s]/g, '').split(',').filter(Boolean); if (mods.has('m:' + otro)) add('cod', k, 'm:' + otro, { nombres, ev: path.posix.basename(rel) + ' → modules.' + otro }); }
      if (CLIENTE_HTTP_PY.test(t)) {
        const envs = [...new Set([...t.matchAll(/settings\.([A-Z][A-Z0-9_]+)/g)].map(x => x[1]).filter(n => /(URL|URI|HOST|ENDPOINT|API|BASE|SERVICE|WEBHOOK)/.test(n)))];
        const def = (A.externos || []).find(e => (e.patrones || []).some(p => new RegExp(p, 'i').test(rel) || envs.some(v => new RegExp(p, 'i').test(v))));
        const t0 = envs.length ? envs[0].replace(/^(BE_|APP_)/, '').split('_')[0] : '';
        const x = def ? regExt(def.id, def.nombre, 'http') : t0 ? regExt(U.slug(t0), 'Servicio externo ' + t0, 'http') : regExt('http-' + m.id, 'Servicio HTTP externo de ' + m.nombre, 'http');
        add('ext', k, x, { ev: path.posix.basename(rel) + (envs.length ? ' · ' + envs.slice(0, 2).join(', ') : '') });
      }
    }
    for (const t of api.tablas || []) for (const fk of t.fks) {
      const ref = (api.tablas || []).find(x => x.nombre === fk.ref && (x.esquema || null) === (fk.refesquema || null));
      if (t.modulo && ref && ref.modulo && ref.modulo !== t.modulo) add('tab', 'm:' + t.modulo, 'm:' + ref.modulo, { tabla: ref.nombre, ev: t.nombre + '.' + fk.col + ' → ' + ref.nombre });
    }
  }

  const front = fuentes.frontend[0]; const paginas = []; const feCarpetas = {};
  const indiceCtrl = new Map();
  for (const [k, m] of mods) for (const c of m.controladores) for (const e of c.endpoints) {
    const seg = sinPrefijo(e.ruta, prefijo).split('/').filter(Boolean)[0];
    if (seg && !/^\{/.test(seg) && !indiceCtrl.has(seg.toLowerCase())) indiceCtrl.set(seg.toLowerCase(), { mod: k, clase: c.clase, base: seg });
  }
  if (front) {
    const ctxF = cargar(repo, front.src, ignorar); resolverImports(ctxF, alias(repo, front.ruta, front.src)); const F = ctxF.files;
    const cont = CONTENEDORES.filter(c => c !== 'app' || !Object.keys(F).some(k => k.startsWith('modules/'))).map(c => ({ c, n: new Set(Object.keys(F).filter(k => k.startsWith(c + '/') && k.split('/').length > 2).map(k => k.split('/')[1])).size })).sort((a, b) => b.n - a.n)[0];
    const carpetaDe = rel => (cont && cont.n > 1 && rel.startsWith(cont.c + '/') && rel.split('/').length > 2 ? rel.split('/')[1] : null);
    const RX_DECL = /^(?:export\s+(?:default\s+)?)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(class|function\*?|const|let|var|interface|type|enum)\s+(\w+)/gm;
    for (const f of Object.values(F)) {
      f.porNombre = {}; const todas = indiceCtrl.size ? llamadasApi(f.src, indiceCtrl, prefijo) : [];
      f.api = todas; if (!todas.length) continue;
      const decl = [...f.src.matchAll(RX_DECL)]; if (!decl.length) continue;
      const reales = []; const segs = []; const constantes = {};
      decl.forEach((d, i) => { if (/^(interface|type|enum)$/.test(d[1])) return;
        const seg = f.src.slice(d.index, i + 1 < decl.length ? decl[i + 1].index : undefined); segs.push([d[2], seg]);
        const h = llamadasApi(seg, indiceCtrl, prefijo); if (h.length) { f.porNombre[d[2]] = h; if (/^(const|let|var)$/.test(d[1]) && !/=>|function/.test(seg.slice(0, 200))) constantes[d[2]] = h; } });
      for (const [n, seg] of segs) for (const [c, h] of Object.entries(constantes)) if (c !== n && new RegExp('\\b' + c + '\\b').test(seg)) f.porNombre[n] = (f.porNombre[n] || []).concat(h);
      for (const h of Object.values(f.porNombre)) reales.push(...h);
      f.api = reales;
    }
    const rutas = rutasFrontend(ctxF);
    const llamadasPagina = rel => {
      const res = []; const c0 = carpetaDe(rel); const vis = new Set();
      (function w(r, nombres, prof) {
        const f = F[r]; if (!f) return; const k = r + '|' + (nombres ? nombres.join(',') : '*'); if (vis.has(k)) return; vis.add(k);
        if (nombres && nombres.length && Object.keys(f.porNombre).length) { for (const n of nombres) for (const h of (f.porNombre[n] || [])) res.push(h); }
        else for (const h of f.api) res.push(h);
        if (prof >= 3) return;
        for (const i of f.imports) { if (!i.a) continue; const ci = carpetaDe(i.a);
          if (c0 && ci === c0) w(i.a, i.nombres.length ? i.nombres : null, prof + 1);
          else if (i.nombres.length && !i.tipo) { const g = F[i.a]; if (g) for (const n of i.nombres) for (const h of (g.porNombre[n] || [])) res.push(h); } }
      })(rel, null, 0);
      return res;
    };
    for (const r of rutas) {
      const cuenta = {}; const llamadas = r.archivo ? llamadasPagina(r.archivo) : [];
      for (const h of llamadas) cuenta[h.mod] = (cuenta[h.mod] || 0) + 1;
      let dueno = (A.paginas || {})[r.componente] ? 'id:' + A.paginas[r.componente] : null;
      if (!dueno) { const top = Object.entries(cuenta).sort((x, y) => y[1] - x[1]); if (top.length) dueno = top[0][0]; }
      paginas.push(Object.assign({}, r, { carpeta: r.archivo ? carpetaDe(r.archivo) : null, dueno, llamadas }));
    }
    const carps = new Set(Object.keys(F).map(carpetaDe).filter(Boolean));
    for (const c of carps) {
      let d = A.frontend[c] ? 'id:' + A.frontend[c] : mods.has('m:' + c) ? 'm:' + c : null;
      if (!d) { const v = {}; for (const p of paginas) if (p.carpeta === c && p.dueno) v[p.dueno] = (v[p.dueno] || 0) + 1; const t = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; if (t) d = t[0]; }
      if (!d) { const v = {}; for (const f of Object.values(F)) if (carpetaDe(f.rel) === c) for (const h of f.api) v[h.mod] = (v[h.mod] || 0) + 1; const t = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; if (t) d = t[0]; }
      feCarpetas[c] = { id: c, nombre: U.legible(c), dueno: d, archivos: Object.keys(F).filter(k => carpetaDe(k) === c).length };
    }
    for (const p of paginas) if (!p.dueno && p.carpeta && feCarpetas[p.carpeta]) p.dueno = feCarpetas[p.carpeta].dueno;
    const libs = new Set(front.libs || []); const nombresArch = Object.keys(F).map(k => path.posix.basename(k));
    const bus = rx => nombresArch.filter(n => rx.test(n)).slice(0, 3).map(n => n.replace(/\.\w+$/, ''));
    const piezas = [];
    const auth = ['oidc-client-ts', 'react-oidc-context', '@azure/msal-browser', '@azure/msal-react', 'keycloak-js'].filter(l => libs.has(l)); const authF = bus(/^(Auth\w*|\w*Auth(Context|Provider|Guard)?|Require(Auth|Rol)|\w*[Ss]ession\w*)\.(tsx?|jsx?)$/);
    if (auth.length || authF.length) piezas.push({ titulo: 'Autenticación', lineas: [auth.join(' · '), authF.join(' · ')].filter(Boolean) });
    const httpF = bus(/^(api|http|fetcher|client|apiClient|\w*Repository|\w*api\.helper|request)\.(tsx?|jsx?)$/i); const httpL = ['axios', 'ky', '@tanstack/react-query', 'swr'].filter(l => libs.has(l));
    if (httpF.length || httpL.length) piezas.push({ titulo: 'Cliente HTTP', lineas: [httpL.join(' · '), httpF.join(' · ')].filter(Boolean) });
    const rt = ['react-router-dom', 'react-router', '@tanstack/react-router'].filter(l => libs.has(l)); if (rt.length || rutas.length) piezas.push({ titulo: 'Navegación', lineas: [rt.join(' · '), rutas.length + ' rutas de pantalla'].filter(Boolean) });
    const st = ['@reduxjs/toolkit', 'redux', 'zustand', 'jotai'].filter(l => libs.has(l)); const ctxs = bus(/Context\.(tsx?|jsx?)$/); if (st.length || ctxs.length) piezas.push({ titulo: 'Estado compartido', lineas: [st.join(' · '), ctxs.join(' · ')].filter(Boolean) });
    const gr = ['echarts', 'echarts-for-react', 'recharts', 'chart.js', 'd3'].filter(l => libs.has(l)); if (gr.length) piezas.push({ titulo: 'Gráficas', lineas: [gr.join(' · ')] });
    const ui = ['tailwindcss', '@mui/material', 'antd', 'bootstrap', '@chakra-ui/react'].filter(l => libs.has(l)); if (ui.length) piezas.push({ titulo: 'Interfaz', lineas: [ui.join(' · ')] });
    out.frontend = { marco: front.marco, version: front.version, ruta: front.ruta, archivos: Object.keys(F).length, contenedor: cont && cont.n > 1 ? cont.c : null, rutas: rutas.length, piezas, idp: auth.length > 0,
      llamaApi: Object.values(F).some(f => /Authorization|Bearer/.test(f.src)) ? 'HTTPS · JSON · token Bearer' : 'HTTPS · JSON' };
    heuristicas.push('Frontend: ' + rutas.length + ' rutas leídas de <Route> y de objetos { path, element|component }; el módulo dueño de cada pantalla es el del backend al que más llama (literales con /' + (prefijo || 'api') + '/… o con la base de un router junto a fetch, super() o un repositorio); una carpeta del frontend con el mismo nombre que un módulo del API es de ese módulo.');
    for (const p of paginas) { if (!p.dueno) continue; const vistos = new Set(); for (const h of p.llamadas) { if (h.mod === p.dueno || vistos.has(h.base)) continue; vistos.add(h.base); add('http', p.dueno, h.mod, { base: h.base, ev: p.componente + ' → /' + (prefijo ? prefijo + '/' : '') + h.base }); } }
  }

  const final = {}; for (const [k, m] of mods) final[k] = m.id;
  for (const [id, cfg] of Object.entries(A.modulos || {})) for (const f of (cfg.fusionar || [])) for (const [k, m] of mods) if (m.id === f) final[k] = id;
  const resolver = k => (k && k.startsWith('id:') ? k.slice(3) : k && k.startsWith('x:') ? k : final[k] || null);
  const agrup = new Map();
  for (const [k, m] of mods) {
    const id = final[k]; const cfg = (A.modulos || {})[id] || {}; if (cfg.ocultar) continue;
    let g = agrup.get(id); if (!g) { g = { id, nombre: cfg.nombre || m.nombre, dominio: cfg.dominio || null, dirs: [], carpetas: [], controladores: [], servicios: [], tareas: [], paginas: [], comunes: new Map(), capacidades: [], descripcion: cfg.descripcion || '' }; agrup.set(id, g); }
    g.dirs.push(m.dir); g.carpetas.push(m.carpeta); g.controladores.push(...m.controladores); g.servicios.push(...m.servicios);
  }
  for (const p of paginas) { const id = resolver(p.dueno); p.modulo = id && agrup.has(id) ? id : null; if (p.modulo) agrup.get(p.modulo).paginas.push(p); }
  for (const c of Object.values(feCarpetas)) { const id = resolver(c.dueno); c.modulo = id && agrup.has(id) ? id : null; }

  const capMod = {};
  const normRuta = r => String(r || '').replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
  for (const cap of specs.capacidades) {
    const explicito = Object.entries(A.modulos || {}).filter(([, c]) => (c.capacidades || []).includes(cap.id)).map(([id]) => id);
    if (explicito.length) { capMod[cap.id] = explicito; continue; }
    const ids = [];
    for (const c of cap.codigo.map(x => x.replace(/\\/g, '/').replace(/\/+$/, ''))) {
      const deApi = back && c.startsWith(back.ruta + '/modules/') ? resolver('m:' + c.slice(back.ruta.length + 9).split('/')[0]) : null;
      const deWeb = front && c.startsWith(front.src + '/') ? (feCarpetas[c.slice(front.src.length + 1).split('/')[1]] || {}).modulo : null;
      for (const id of [deApi, deWeb]) if (id && agrup.has(id) && !ids.includes(id)) ids.push(id);
    }
    if (!ids.length) for (const p of paginas) if (p.modulo && normRuta(p.ruta) === normRuta(cap.ruta) && !ids.includes(p.modulo)) ids.push(p.modulo);
    capMod[cap.id] = ids;
  }
  for (const [cap, lista] of Object.entries(capMod)) lista.forEach((id, i) => { const g = agrup.get(id); if (g) g.capacidades.push({ id: cap, principal: i === 0 }); });
  for (const g of agrup.values()) g.funcs = g.capacidades.filter(c => c.principal).map(c => specs.capacidades.find(x => x.id === c.id)).filter(Boolean).reduce((a, c) => a + c.funcs.length, 0);
  if (specs.capacidades.length) heuristicas.push('Especificación ↔ módulos: cada PAN se asigna a los módulos de las carpetas que cita en `codigo`; si no las cita, al módulo dueño de la pantalla de su `ruta`. Se puede fijar con ajustes.modulos.<id>.capacidades.');

  const sinCodigo = specs.capacidades.filter(c => !(capMod[c.id] || []).length).map(c => c.id);
  if (sinCodigo.length) avisos.push(sinCodigo.length + ' PAN sin módulo de código (su `codigo` no existe o no tiene endpoints ni pantalla enrutada): ' + sinCodigo.slice(0, 8).join(', ') + '.');
  for (const i of specs.integraciones || []) {
    const x = regExt(U.slug(i.id), i.nombre + (i.tipo ? ' (' + i.tipo + ')' : ''), i.tipo === 'manual' ? 'manual' : 'integracion');
    const pans = String(i.campos['Entra por'] || '').match(/PAN-\d+/g) || [];
    for (const p of pans) for (const id of capMod[p] || []) add('ext', x, 'id:' + id, { ev: i.id + ' entra por ' + p });
  }

  const nombresDom = (A.dominios && A.dominios.nombres) || {};
  const modeloDe = id => { const cap = specs.capacidades.find(c => c.id === id); return cap && (specs.modelos || []).find(m => m.id === cap.modelo); };
  const doms = new Map();
  for (const g of agrup.values()) {
    const principal = g.capacidades.find(c => c.principal); const mod = principal && modeloDe(principal.id);
    let d = g.dominio || (mod ? mod.nombre : principal ? 'Otros módulos' : 'Plataforma');
    d = nombresDom[d] || d; g.dominio = d;
    if (!doms.has(d)) doms.set(d, []); doms.get(d).push(g.id);
  }
  const ordenDom = (A.dominios && A.dominios.orden) || [];
  const ultimo = n => (n === 'Plataforma' ? 2 : n === 'Otros módulos' ? 1 : 0);
  out.dominios = [...doms.entries()].map(([nombre, ids]) => ({ nombre, modulos: ids })).sort((a, b) => { const ia = ordenDom.indexOf(a.nombre), ib = ordenDom.indexOf(b.nombre); if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); return ultimo(a.nombre) - ultimo(b.nombre) || b.modulos.length - a.modulos.length; });
  heuristicas.push('Bloques = el MOD del PAN principal de cada módulo; los módulos sin PAN van a «Plataforma». Se fijan con ajustes.modulos.<id>.dominio.');

  const ext = new Map([...extReg.values()].map(e => [e.id, e])); for (const e of (A.externos || [])) { const k = 'x:' + e.id; if (ext.has(k)) ext.get(k).nombre = e.nombre || ext.get(k).nombre; }
  const agg = new Map();
  for (const c of crudas) {
    const de = resolver(c.de), a = resolver(c.a); if (!de || !a || de === a) continue;
    if (!de.startsWith('x:') && !agrup.has(de)) continue; if (!a.startsWith('x:') && !agrup.has(a)) continue;
    const k = c.tipo + '|' + de + '|' + a; let g = agg.get(k); if (!g) { g = { tipo: c.tipo, de, a, items: [] }; agg.set(k, g); } g.items.push(c.item);
  }
  const nom = id => (id.startsWith('x:') ? (ext.get(id) || {}).nombre || id : (agrup.get(id) || {}).nombre || id);
  for (const g of agg.values()) {
    const n = g.items.length; let corto = '', detalle = '';
    if (g.tipo === 'cod') { const cnt = {}; for (const it of g.items) for (const x of it.nombres) cnt[x] = (cnt[x] || 0) + 1; const ns = Object.entries(cnt).sort((x, y) => y[1] - x[1]).map(x => x[0]); corto = 'importa ' + (ns[0] || 'código') + (ns.length > 1 ? ' +' + (ns.length - 1) : ''); detalle = nom(g.de) + ' importa código de ' + nom(g.a) + ' (' + n + (n === 1 ? ' importación' : ' importaciones') + '): ' + ns.slice(0, 8).join(', ') + '. Archivos: ' + [...new Set(g.items.map(i => i.ev))].slice(0, 4).join('; '); }
    if (g.tipo === 'http') { const bs = [...new Set(g.items.map(i => i.base))]; corto = 'HTTP /' + bs[0] + (bs.length > 1 ? ' +' + (bs.length - 1) : ''); detalle = 'Pantallas de ' + nom(g.de) + ' llaman al API de ' + nom(g.a) + ': ' + [...new Set(g.items.map(i => i.ev))].slice(0, 5).join('; '); }
    if (g.tipo === 'tab') { const ts = [...new Set(g.items.map(i => i.tabla))]; corto = 'tabla ' + ts[0] + (ts.length > 1 ? ' +' + (ts.length - 1) : ''); detalle = nom(g.de) + ' referencia tablas de ' + nom(g.a) + ' por clave foránea: ' + ts.slice(0, 6).join(', ') + '. ' + [...new Set(g.items.map(i => i.ev))].slice(0, 3).join('; '); }
    if (g.tipo === 'ext') { corto = g.a.startsWith('x:') ? 'llama a ' + U.recortar(nom(g.a), 22) : 'recibe de ' + U.recortar(nom(g.de), 20); detalle = nom(g.de) + ' → ' + nom(g.a) + ': ' + [...new Set(g.items.map(i => i.ep || i.ev))].slice(0, 5).join('; '); }
    out.conexiones.push({ tipo: g.tipo, de: g.de, a: g.a, n, corto: U.recortar(corto, 30), etiqueta: corto, detalle: U.recortar(detalle, 420) });
  }
  out.externos = [...ext.values()].filter(e => e.tipo !== 'http' || out.conexiones.some(c => c.de === e.id || c.a === e.id));

  out.modulos = [...agrup.values()].map(g => ({
    id: g.id, nombre: g.nombre, dominio: g.dominio, carpetas: g.carpetas, capacidades: g.capacidades, funcs: g.funcs || 0, descripcion: g.descripcion,
    controladores: g.controladores, servicios: [...new Set(g.servicios)], tareas: [], tablas: [],
    paginas: g.paginas.map(p => ({ ruta: p.ruta, componente: p.componente, archivo: p.archivo, roles: p.roles })), comunes: [],
  }));
  out.frontendCarpetas = Object.values(feCarpetas).map(c => ({ id: c.id, nombre: c.nombre, modulo: c.modulo, archivos: c.archivos }));
  out.paginasSinModulo = paginas.filter(p => !p.modulo).map(p => p.ruta + ' (' + p.componente + ')').slice(0, 40);

  if (back && api) {
    const comunes = rutasApi.filter(r => !r.modulo);
    const todos = rutasApi.flatMap(r => r.metodos.map(m => ({ r, m })));
    const cuenta = l => { const c = {}; for (const x of l) c[x] = (c[x] || 0) + 1; return Object.entries(c).sort((x, y) => y[1] - x[1]).map(([k, v]) => k + ' ×' + v); };
    out.backend = { marco: back.marco, version: back.version, ruta: back.ruta, prefijo, controllers: out.modulos.reduce((a, m) => a + m.controladores.length, 0), endpoints: todos.length,
      endpointsEnModulos: out.modulos.reduce((a, m) => a + m.controladores.reduce((b, c) => b + c.endpoints.length, 0), 0), servicios: out.modulos.reduce((a, m) => a + m.servicios.length, 0),
      comunes: comunes.length ? controladores(comunes) : [], pipeline: pipelineDe(api, U.leer(path.join(repo, back.ruta, 'main.py')), rutasApi), tareas: 0,
      seguridad: { guards: cuenta(todos.flatMap(({ r }) => guardsDe(r))), dependencias: cuenta(todos.flatMap(({ r }) => (r.dependencias_sesion || []).concat(r.dependencias_rol || []))),
        publicos: todos.filter(({ r }) => r.publico).length, apiKey: todos.filter(({ r }) => r.apikey).length, roles: [...new Set(rutasApi.flatMap(r => r.roles))].slice(0, 20), globales: [] } };
  }

  const migracion = migracionDe(repo, fuentes.migraciones.archivos);
  const tablas = ((api && api.tablas) || []).map(t => ({ nombre: t.nombre, esquema: t.esquema || '', entidad: t.clase, vista: false, archivo: t.archivo ? back.ruta + '/' + t.archivo : null,
    modulo: t.modulo ? resolver('m:' + t.modulo) : null, columnas: t.columnas, fks: t.fks.map(fk => ({ col: fk.col, ref: fk.ref, refcol: fk.refcol, nombre: fk.nombre, ondelete: fk.ondelete, origen: 'modelo' })),
    indices: t.indices, migracion: migracion(t.nombre) }));
  for (const t of tablas) { const m = out.modulos.find(x => x.id === t.modulo); if (m) m.tablas.push(t.nombre); }
  out.datos = { motor: (fuentes.stack.datos || []).join(' · '), orm: (fuentes.stack.orm || []).join(' · '), entidades: tablas.filter(t => t.entidad).length, migraciones: fuentes.migraciones.archivos.length, tablas: tablas.sort((a, b) => a.nombre.localeCompare(b.nombre)) };
  avisos.push(...((api && api.avisos) || []));
  if (!out.modulos.length) avisos.push('No se detectaron módulos en el código. Revisa raices.backend en ajustes.json o la carpeta modules/ del API.');
  if (out.paginasSinModulo.length) avisos.push(out.paginasSinModulo.length + ' pantallas sin módulo dueño (no llaman al API o no se pudo resolver su archivo). Asígnalas con ajustes.paginas si importa.');
  return out;
}

module.exports = { extraerCodigo };
