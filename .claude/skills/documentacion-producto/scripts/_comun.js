'use strict';
const fs = require('fs');
const path = require('path');

const SKILL_DIR = path.resolve(__dirname, '..');
const ASSETS = path.join(SKILL_DIR, 'assets');

const IGNORAR_DIRS = new Set(['node_modules', '.git', '.svn', 'dist', 'build', 'out', 'coverage', 'bin', 'obj', 'target',
  '.next', '.nuxt', '.angular', '.cache', '.turbo', '.vitest-report', 'playwright-report', 'test-results', '__pycache__',
  '.venv', 'venv', 'vendor', 'packages-cache', '.idea', '.vscode', '.agent', '.claude', '.github-cache']);

function salir(msg, codigo = 1) {
  process.stderr.write('ERROR: ' + msg + '\n');
  process.exit(codigo);
}
function aviso(msg) { process.stderr.write('AVISO: ' + msg + '\n'); }

// def = {clave: {ayuda, def, bandera}}
function argumentos(def, ayudaGeneral) {
  const out = {}; const argv = process.argv.slice(2);
  for (const [k, v] of Object.entries(def)) out[k] = v.bandera ? false : v.def;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') {
      const filas = Object.entries(def).map(([k, v]) => '  --' + k + (v.bandera ? '' : ' <valor>') + '\n      ' + v.ayuda + (v.def !== undefined && !v.bandera ? ' (por defecto: ' + v.def + ')' : ''));
      process.stdout.write(ayudaGeneral.trim() + '\n\nOpciones:\n' + filas.join('\n') + '\n');
      process.exit(0);
    }
    if (!a.startsWith('--')) salir('Argumento inesperado «' + a + '». Usa --help para ver las opciones.');
    const k = a.slice(2);
    if (!(k in def)) salir('Opción desconocida --' + k + '. Usa --help para ver las opciones.');
    if (def[k].bandera) out[k] = true;
    else { if (i + 1 >= argv.length) salir('Falta el valor de --' + k + '.'); out[k] = argv[++i]; }
  }
  return out;
}

function existe(p) { try { fs.accessSync(p); return true; } catch (e) { return false; } }
function esDir(p) { try { return fs.statSync(p).isDirectory(); } catch (e) { return false; } }
function leer(p) { try { return fs.readFileSync(p, 'utf8').replace(/^﻿/, ''); } catch (e) { return ''; } }
function leerJson(p, porDefecto) {
  const t = leer(p); if (!t) return porDefecto;
  try { return JSON.parse(t); } catch (e) { salir('El JSON ' + p + ' no es válido: ' + e.message + '. Corrígelo (comas, comillas) y vuelve a ejecutar.'); }
}
function leerJsonc(p) {
  const t = leer(p); if (!t) return null;
  const sinCom = t.replace(/\\"|"(?:\\"|[^"])*"|(\/\/.*|\/\*[\s\S]*?\*\/)/g, (m, g) => (g ? '' : m)).replace(/,(\s*[}\]])/g, '$1');
  try { return JSON.parse(sinCom); } catch (e) { return null; }
}
function escribir(p, contenido) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, contenido, 'utf8'); }
function escribirJson(p, datos) { escribir(p, JSON.stringify(datos, null, 1)); }

function recorrer(dir, filtro, opt = {}) {
  const out = []; const max = opt.max || 200000; const ignorar = opt.ignorar || [];
  (function w(d, prof) {
    if (out.length >= max || prof > (opt.profundidad || 40)) return;
    let items; try { items = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const f of items) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) {
        if (IGNORAR_DIRS.has(f.name) || (f.name.startsWith('.') && !opt.ocultas)) continue;
        if (ignorar.some(rx => rx.test(p.replace(/\\/g, '/')))) continue;
        w(p, prof + 1);
      } else if (!filtro || filtro(f.name, p)) out.push(p);
    }
  })(dir, 0);
  return out;
}
const rel = (base, p) => path.relative(base, p).replace(/\\/g, '/');

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function slug(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x'; }
function sinTildes(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
function tokens(s) {
  return sinTildes(String(s || '').replace(/([a-z])([A-Z])/g, '$1 $2')).toLowerCase().split(/[^a-z0-9]+/)
    .filter(t => t.length > 1 && !['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'por', 'con', 'module', 'modulo', 'modules', 'src', 'app', 'api', 'web', 'controller', 'service'].includes(t))
    .map(t => t.replace(/(es|s)$/, (m) => (t.length > 4 ? '' : m)));
}
function similitud(a, b) {
  const A = new Set(tokens(a)), B = new Set(tokens(b)); if (!A.size || !B.size) return 0;
  let i = 0; for (const t of A) if (B.has(t)) i++;
  return i / Math.min(A.size, B.size) * (i / Math.max(A.size, B.size)) ** 0.5;
}

const ACENTOS = { auditoria: 'auditoría', rotulos: 'rótulos', rotulo: 'rótulo', parametro: 'parámetro', parametros: 'parámetros',
  catalogo: 'catálogo', catalogos: 'catálogos', articulo: 'artículo', articulos: 'artículos', menu: 'menú', bitacora: 'bitácora',
  celula: 'célula', celulas: 'células', analitica: 'analítica', politica: 'política', politicas: 'políticas', categoria: 'categoría',
  categorias: 'categorías', tecnico: 'técnico', numero: 'número', codigo: 'código', pagina: 'página', paginas: 'páginas',
  metrica: 'métrica', metricas: 'métricas', energia: 'energía', garantia: 'garantía', vehiculo: 'vehículo', logistica: 'logística',
  telefono: 'teléfono', basico: 'básico', basicos: 'básicos', unico: 'único', ultimo: 'último', historico: 'histórico', publico: 'público' };
function legible(s) {
  const base = String(s || '').replace(/\.(module|controller|service|entity)$/i, '').replace(/(Module|Controller|Service)$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[-_./]+/g, ' ').trim().toLowerCase();
  const pal = base.split(/\s+/).filter(Boolean).map(w => ACENTOS[w] || w.replace(/cion$/, 'ción').replace(/sion$/, 'sión'));
  const t = pal.join(' ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : String(s || '');
}

const RX_HISTORIAL = /\s*\*?\((?=[^()]*\b(?:change|changes|cambio|cambios|correcci[oó]n|fix|hotfix|redacci[oó]n|nuevo|nueva|actor modificado|vacante)\b)[^()]*\)\*?/gi;
function limpiarHistorial(t) {
  return String(t || '').replace(RX_HISTORIAL, '').replace(/\*\(\s*\)\*/g, '').replace(/[ \t]{2,}/g, ' ');
}
function textoPlano(md) {
  return limpiarHistorial(md).replace(/`([^`]*)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').replace(/\s+([,.;:])(?=\s|$)/g, '$1').replace(/\(\s*\)/g, '').trim();
}
function mdLinea(md) {
  const partes = String(limpiarHistorial(md) || '').split(/(`[^`]*`)/g);
  return partes.map(p => (p.startsWith('`') && p.endsWith('`') && p.length > 1 ? '<code>' + esc(p.slice(1, -1)) + '</code>'
    : esc(p).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>'))).join('').replace(/\s{2,}/g, ' ').trim();
}
function primerasFrases(t, n = 2, max = 320) {
  const p = textoPlano(t); const fr = p.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡«"(])/);
  let s = fr.slice(0, n).join(' ').trim(); if (s.length > max) s = s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';
  return s;
}
const IRREG = { mostrar: 'muestra', poder: 'puede', convertir: 'convierte', mantener: 'mantiene', tener: 'tiene', obtener: 'obtiene', contener: 'contiene',
  volver: 'vuelve', devolver: 'devuelve', requerir: 'requiere', seguir: 'sigue', elegir: 'elige', cerrar: 'cierra', encontrar: 'encuentra', mover: 'mueve',
  recordar: 'recuerda', sugerir: 'sugiere', incluir: 'incluye', excluir: 'excluye', construir: 'construye', distribuir: 'distribuye', ser: 'es', estar: 'está',
  hacer: 'hace', ir: 'va', ver: 've', dar: 'da', decir: 'dice', poner: 'pone', salir: 'sale', traer: 'trae', impedir: 'impide', repetir: 'repite', medir: 'mide',
  pedir: 'pide', servir: 'sirve', reiniciar: 'reinicia', advertir: 'advierte', probar: 'prueba', comprobar: 'comprueba', acordar: 'acuerda', contar: 'cuenta', soltar: 'suelta', despertar: 'despierta' };
function conjugar(v, plural) {
  const base = IRREG[v] || (/ar$/.test(v) ? v.slice(0, -2) + 'a' : /[ei]r$/.test(v) ? v.slice(0, -2) + 'e' : null);
  if (!base) return null;
  return plural ? (base === 'es' ? 'son' : base === 'está' ? 'están' : base === 'va' ? 'van' : base === 've' ? 'ven' : base === 'da' ? 'dan' : base + 'n') : base;
}
function indicativo(s) {
  let t = String(s || '').replace(/^El sistema deber[aá]\s+(\w+)/i, (m, v) => { const c = conjugar(v.toLowerCase(), false); return c ? c.charAt(0).toUpperCase() + c.slice(1) : m; });
  t = t.replace(/\bdeber[aá]n\s+(\w+)/gi, (m, v) => conjugar(v.toLowerCase(), true) || m).replace(/\bdeber[aá]\s+(\w+)/gi, (m, v) => conjugar(v.toLowerCase(), false) || m);
  return t;
}
function datosAdo(remoto, aj, conf) {
  const u = remotoLimpio(remoto || ''); let org = '', proy = '';
  let m = u.match(/dev\.azure\.com\/([^/]+)\/([^/]+)\/_git\//i); if (m) { org = m[1]; proy = m[2]; }
  m = !org && u.match(/\/\/([^./]+)\.visualstudio\.com\/(?:DefaultCollection\/)?([^/]+)\/_git\//i); if (m) { org = m[1]; proy = m[2]; }
  const a = (aj && aj.ado) || {}; const c = conf || {};
  return { organizacion: a.organizacion || decodeURIComponent(org), proyecto: a.proyecto || c.proyecto || decodeURIComponent(proy), team: a.team || '', areaPath: a.areaPath || c.area_path || '',
    proceso: a.proceso || '', epic: String(a.epic || c.epic || ''), modo: c.modo || '', ultimaLectura: a.ultimaLectura || '', fuente: a.fuente || '' };
}
function recortar(s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n - 1).replace(/[\s·,;:]+\S*$/, '') + '…' : s; }

// Un visor con CSP estricta solo acepta esa URL exacta con ese integrity: cambiar de versión exige cambiar URL, huella y RED_PERMITIDA.
const MERMAID = { src: 'https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js', integrity: 'sha384-WmdflGW9aGfoBdHc4rRyWzYuAjEmDwMdGdiPNacbwfGKxBW/SO6guzuQ76qjnSlr' };
const FUENTE_WEB = 'https://fonts.googleapis.com/css2?family=Titillium+Web:wght@300;400;600;700;900&display=swap';
const RED_PERMITIDA = ['cdn.jsdelivr.net/npm/mermaid@10.9.1/', 'fonts.googleapis.com', 'fonts.gstatic.com'];
const remotoLimpio = u => String(u || '').replace(/^(\w+:\/\/)[^@/]+@/, '$1');

module.exports = { datosAdo, indicativo, MERMAID, FUENTE_WEB, RED_PERMITIDA, remotoLimpio, SKILL_DIR, ASSETS, IGNORAR_DIRS, salir, aviso, argumentos, existe, esDir, leer, leerJson, leerJsonc, escribir, escribirJson,
  recorrer, rel, esc, slug, sinTildes, tokens, similitud, legible, limpiarHistorial, textoPlano, mdLinea, primerasFrases, recortar };
