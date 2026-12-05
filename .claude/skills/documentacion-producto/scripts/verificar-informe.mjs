#!/usr/bin/env node
// El informe puede terminar adjunto en un correo: es error lo que no debe salir del repo o rompe el entregable; el estilo solo avisa.
import { readFileSync, existsSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { createRequire } from 'node:module';

const { MERMAID, FUENTE_WEB } = createRequire(import.meta.url)('./_comun.js');

const errores = [];
const avisos = [];

const err = (archivo, regla, detalle) => errores.push({ archivo, regla, detalle });
const avi = (archivo, regla, detalle) => avisos.push({ archivo, regla, detalle });

const linea = (txt, i) => txt.slice(0, i).split('\n').length;

const ctx = (txt, i, n = 70) => txt.slice(Math.max(0, i - 12), i + n).replace(/\s+/g, ' ').trim();

const SECRETOS = [
  [/\b(password|pwd|contrase(?:n|ñ)a)\s*[:=]\s*(?!["']?\s*(?:#\{|\{\{|&lt;|<|$))["']?[^\s"'<>,;]{3,}/gi,
    'Contrasena con valor asignado'],
  [/\b(client_?secret|api_?key|apikey|secret_?key|access_?token|refresh_?token)\s*[:=]\s*(?!["']?\s*(?:#\{|\{\{|&lt;|<|$))["']?[^\s"'<>,;]{6,}/gi,
    'Secreto o token con valor asignado'],
  [/\b(Server|Data Source)\s*=\s*[^\s;"'<>]+\s*;\s*(Initial Catalog|Database)\s*=/gi,
    'Cadena de conexion a base de datos'],
  [/\bBearer\s+eyJ[A-Za-z0-9._-]{10,}/g, 'JWT literal'],
  [/\bsk-[A-Za-z0-9]{16,}/g, 'API key estilo sk-'],
  [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g, 'Clave privada embebida'],
];

const CORREO = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const CORREO_OK = /^(?:usuario|correo|nombre|ejemplo|example|soporte|noreply|no-reply)@|@(?:ejemplo|example)\./i;

const PENDIENTES = [
  [/\[SIN DATO EN REPO:/g, 'Vacio sin resolver ([SIN DATO EN REPO:)'],
  [/\[NEEDS CLARIFICATION/g, 'Vacio sin resolver ([NEEDS CLARIFICATION)'],
  [/\{\{[A-Z_]+\}\}/g, 'Marcador de plantilla sin sustituir'],
  // Sensible a mayusculas a proposito: "todo" es una palabra corriente en espanol.
  [/\bTODO:|\bFIXME\b|\bXXX:|\bPENDIENTE DE COMPLETAR\b|lorem ipsum/g, 'Marcador de borrador'],
];

const PALETA_TQ = new Set([
  '#0046AD', '#009FDA', '#FFFFFF', '#FFF', '#6D6E71',
  '#3F9C35', '#E98300', '#DC5034', '#A90061', '#A8B400', '#D10074',
  // neutros de superficie: no son de la marca, los admite references/sistema-diseno.md, sección «Paleta»
  '#FCFCFB', '#F9F9F7', '#0B0B0B', '#96958D', '#E1E0D9', '#C3C2B7', '#F5F5F6', '#D9DADB',
]);

function verificarComun(archivo, txt) {
  for (const [re, regla] of SECRETOS) {
    for (const m of txt.matchAll(re)) {
      err(archivo, regla, `linea ${linea(txt, m.index)}: ${ctx(txt, m.index)}`);
    }
  }
  for (const m of txt.matchAll(CORREO)) {
    if (CORREO_OK.test(m[0])) continue;
    err(archivo, 'Correo electronico', `linea ${linea(txt, m.index)}: ${m[0]}`);
  }
  for (const [re, regla] of PENDIENTES) {
    for (const m of txt.matchAll(re)) {
      err(archivo, regla, `linea ${linea(txt, m.index)}: ${ctx(txt, m.index, 50)}`);
    }
  }
  if (!/uso interno/i.test(txt)) {
    err(archivo, 'Clasificacion ausente', 'Falta la marca "Uso interno" exigida por el skill');
  }
}

function verificarHtml(archivo, txt) {
  // La fuente web se tolera porque sin red el navegador usa la de respaldo y el informe sigue legible.
  const attr = (tag, n) => { const m = tag.match(new RegExp('\\s' + n + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'=<>`]+))', 'i')); return m ? (m[1] ?? m[2] ?? m[3]) : undefined; };
  const recursoExterno = /<(?:script|link|img|iframe|source|video|audio)\b[^>]*\b(?:src|href)\s*=\s*["']?https?:\/\/[^>]*>/gi;
  let mermaid = 0;
  for (const m of txt.matchAll(recursoExterno)) {
    const tag = m[0]; const url = attr(tag, 'src') ?? attr(tag, 'href') ?? '';
    if (/^<script/i.test(tag) && url === MERMAID.src) {
      mermaid++;
      if (attr(tag, 'integrity') !== MERMAID.integrity || attr(tag, 'crossorigin') !== 'anonymous') {
        err(archivo, 'Mermaid sin huella SRI', `linea ${linea(txt, m.index)}: falta integrity="${MERMAID.integrity}" o crossorigin="anonymous"`);
      }
      continue;
    }
    if (/^<link/i.test(tag) && (url === FUENTE_WEB || /^https:\/\/fonts\.(googleapis|gstatic)\.com\/?$/.test(url))) continue;
    err(archivo, 'Recurso externo', `linea ${linea(txt, m.index)}: ${ctx(txt, m.index, 90)}`);
  }
  if (/<pre class="mermaid">/.test(txt) && !mermaid) avi(archivo, 'Mermaid ausente', 'Hay diagramas Mermaid pero no se carga la librería');
  if (/securityLevel\s*:\s*['"]loose['"]/.test(txt)) err(archivo, 'Mermaid inseguro', "securityLevel debe ser 'strict'");

  const ids = new Set([...txt.matchAll(/\bid\s*=\s*["']([^"']+)["']/g)].map((m) => m[1]));
  const pg = txt.match(/window\.__PAGES\s*=\s*(\{[\s\S]*?\});/);
  if (pg) { try { Object.keys(JSON.parse(pg[1])).forEach((k) => ids.add(k)); } catch { avi(archivo, 'Mapa de páginas ilegible', 'window.__PAGES no es JSON'); } }
  const rotas = new Set();
  for (const m of txt.matchAll(/\bhref\s*=\s*["']#([^"']+)["']/g)) {
    if (!ids.has(m[1])) rotas.add(m[1]);
  }
  for (const id of rotas) err(archivo, 'Ancla rota', `href="#${id}" no tiene destino`);

  if (!/<footer[\s>]/i.test(txt)) err(archivo, 'Footer ausente', 'Falta el <footer> con fecha y fuentes');
  else if (!/[Ff]echa de generaci/.test(txt)) {
    err(archivo, 'Firma incompleta', 'El footer no declara la fecha de generacion');
  }

  const tablas = [...txt.matchAll(/<table[\s>][\s\S]*?<\/table>/g)];
  let sinThead = 0, sinScope = 0, sinScroll = 0;
  for (const t of tablas) {
    if (!/<thead[\s>]/.test(t[0])) sinThead++;
    if (!/\bscope\s*=/.test(t[0])) sinScope++;
    const antes = txt.slice(Math.max(0, t.index - 120), t.index);
    if (!/class\s*=\s*["'][^"']*(tabla-scroll|table-scroll)/.test(antes)) sinScroll++;
  }
  if (sinThead) avi(archivo, 'Tabla sin <thead>', `${sinThead} de ${tablas.length}`);
  if (sinScope) avi(archivo, 'Tabla sin scope=', `${sinScope} de ${tablas.length}`);
  if (sinScroll) avi(archivo, 'Tabla sin .tabla-scroll', `${sinScroll} de ${tablas.length}: desborda en movil`);

  if (/<details[\s>]/.test(txt) && !/@media\s+print[\s\S]*?details/.test(txt)) {
    err(archivo, 'Impresion incompleta',
      'Hay <details> pero @media print no los fuerza abiertos: el PDF perderia el catalogo');
  }
  if (!/<img\b[^>]*\bsrc\s*=\s*["']data:image\/(?:png|svg\+xml);base64,/i.test(txt)) {
    err(archivo, 'Logo ausente', 'El logo debe ir incrustado como data URI (lo hace armar_reporte.js desde assets/logo-tq*)');
  }
  const estilos = [...txt.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|\bstyle\s*=\s*["']([^"']*)["']/gi)]
    .map((m) => m[1] ?? m[2]).join('\n');
  const ajenos = new Set();
  for (const m of estilos.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi)) {
    if (!PALETA_TQ.has(m[0].toUpperCase())) ajenos.add(m[0]);
  }
  for (const m of estilos.matchAll(/\bcolor\s*:\s*(black|#000(?:000)?)\b/gi)) ajenos.add(m[1]);
  if (ajenos.size) {
    avi(archivo, 'Color fuera de la marca', `${[...ajenos].join(', ')} — la paleta esta en references/sistema-diseno.md`);
  }

  if (!/<html[^>]*\blang\s*=/i.test(txt)) avi(archivo, 'Falta lang', '<html> sin atributo lang');
  if (!/<meta[^>]*\bname\s*=\s*["']viewport/i.test(txt)) avi(archivo, 'Falta viewport', 'No es responsive');
}

function verificarMd(archivo, txt) {
  const abre = (re) => [...txt.matchAll(re)].map((m) => m[1]);
  for (const tipo of ['AUTO', 'CURADO']) {
    // Los ids llevan guiones (s4-matriz-acceso): \w+ solo capturaría «s4».
    const ini = abre(new RegExp(`<!--\\s*${tipo}:INICIO\\s+([\\w]+(?:-[\\w]+)*)`, 'g'));
    const fin = abre(new RegExp(`<!--\\s*${tipo}:FIN\\s+([\\w]+(?:-[\\w]+)*)`, 'g'));
    for (const id of ini) if (!fin.includes(id)) err(archivo, `Bloque ${tipo} sin cerrar`, id);
    for (const id of fin) if (!ini.includes(id)) err(archivo, `Bloque ${tipo} sin abrir`, id);
  }
  if (!/<!--\s*CURADO:INICIO/.test(txt)) {
    avi(archivo, 'Sin bloques CURADO',
      'Las secciones 7 y 8 deberian ir en bloques CURADO para sobrevivir a la regeneracion');
  }
}

const archivos = process.argv.slice(2);
if (archivos.includes('--help') || archivos.includes('-h')) { console.log('Uso: node verificar-informe.mjs <PRODUCT.html> [PRODUCT.md] — reglas estáticas del informe; sale con código 1 si hay errores.'); process.exit(0); }
if (!archivos.length) {
  console.error('Uso: node verificar-informe.mjs <archivo.html|archivo.md> [...]');
  process.exit(2);
}

for (const ruta of archivos) {
  if (!existsSync(ruta)) { err(ruta, 'No existe', 'Archivo no encontrado'); continue; }
  const txt = readFileSync(ruta, 'utf8');
  const nombre = basename(ruta);
  verificarComun(nombre, txt);
  if (extname(ruta).toLowerCase() === '.html') verificarHtml(nombre, txt);
  else verificarMd(nombre, txt);
}

const linea80 = '-'.repeat(78);
console.log(linea80);
console.log(`Verificacion del informe de producto — ${archivos.length} archivo(s)`);
console.log(linea80);

for (const [etiqueta, lista] of [['AVISO', avisos], ['ERROR', errores]]) {
  for (const h of lista) console.log(`  [${etiqueta}] ${h.archivo} · ${h.regla}\n           ${h.detalle}`);
}

if (!errores.length && !avisos.length) console.log('  Sin hallazgos.');
console.log(linea80);
console.log(`  ${errores.length} error(es) · ${avisos.length} aviso(s)`);
console.log(linea80);

if (errores.length) {
  console.log('\n  El informe NO se entrega hasta resolver los errores.');
  process.exit(1);
}
