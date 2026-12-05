#!/usr/bin/env node
'use strict';
const path = require('path');
const U = require('./_comun');
const V = require('./_svg');
const { COL, TIPOS, X, n2, text, rect, card, chip, grid, container, flecha, rotulo, svgWrap, grosor, Router, caminoRedondeado, colocarRotulos, verificarRutas } = V;

const AYUDA = `
diagramas_arquitectura.js — Dibuja los diagramas de arquitectura (SVG autocontenidos) y los deja en <salida>/datos/diagramas.json.
  general      capas del sistema: usuarios, frontend, API (recorrido de la petición y dominios con sus módulos), datos,
               seguridad, sistemas externos y despliegue
  conexiones   todas las conexiones entre módulos por tipo (código, HTTP del frontend, tabla de otro módulo, sistema externo),
               enrutadas por canales libres, con filtro, selección por clic, detalle al pasar el cursor
  modulos      un diagrama por módulo: pantallas, routers y servicios, tablas, y sus vecinos (quién lo usa / a quién usa)
Imprime los controles automáticos: flechas sin enrutar y cruces sobre cajas (deben ser 0).

Uso:  node scripts/diagramas_arquitectura.js --salida <carpeta>   (requiere haber corrido extraer.js)
`;

const idSeguro = s => 'n' + U.slug(s).replace(/-/g, '_');
const tipNodo = (m, a) => [m.nombre + ' · ' + m.dominio, m.controladores.reduce((x, c) => x + c.endpoints.length, 0) + ' endpoints · ' + m.paginas.length + ' pantallas · ' + m.tablas.length + ' tablas',
  m.capacidades.length ? 'PAN: ' + m.capacidades.map(c => c.id).join(', ') : '', conteoVecinos(m.id, a)].filter(Boolean).join('\n');
function conteoVecinos(id, a) { const s = a.conexiones.filter(c => c.de === id).length, e = a.conexiones.filter(c => c.a === id).length; return 'Conexiones: ' + s + ' salientes · ' + e + ' entrantes'; }
const nombreDe = (a, id) => (id.startsWith('x:') ? ((a.externos.find(e => e.id === id) || {}).nombre || id) : ((a.modulos.find(m => m.id === id) || {}).nombre || id));
const muestra = c => `<i class="swl" style="border-top:3px ${TIPOS[c].dash ? 'dashed' : 'solid'} ${TIPOS[c].color}"></i>`;

function grupoArista(c, d, pts, pref, rot, a, escala) {
  const t = TIPOS[c.tipo]; const sw = n2(grosor(c.n) * (escala || 1));
  const tip = TIPOS[c.tipo].corto + ' · ' + nombreDe(a, c.de) + ' → ' + nombreDe(a, c.a) + (c.n > 1 ? ' (' + c.n + ')' : '') + '\n' + c.detalle;
  return `<g class="e e-${c.tipo}" data-f="${X(c.de)}" data-t="${X(c.a)}" data-n="${c.n}" data-pts="${pts.map(p => Math.round(p[0]) + ',' + Math.round(p[1])).join(' ')}" data-tip="${X(tip)}">` +
    `<path class="hit" d="${d}" fill="none" stroke="transparent" stroke-width="${n2(sw + 10)}"/><path class="ln" d="${d}" fill="none" stroke="${t.color}" stroke-width="${sw}"${t.dash ? ` stroke-dasharray="${t.dash}"` : ''} marker-end="url(#${pref}mk-${c.tipo})"/>` +
    (rot ? `<g class="lbg"><rect x="${n2(rot.bb.x)}" y="${n2(rot.bb.y)}" width="${n2(rot.bb.w)}" height="${n2(rot.bb.h)}" rx="3" fill="#ffffff" fill-opacity="0.95"/><text x="${n2(rot.x)}" y="${n2(rot.y + 4)}" font-size="11.5" font-weight="700" fill="${t.color}" text-anchor="middle">${X(rot.t)}</text></g>` : '') + '</g>';
}

function general(a, f, s) {
  const LX = 20, MW = 1240, GAP = 90, RW = 340, RX = LX + MW + GAP; let y = 20; let body = ''; const obs = [];
  const frec = new Map(); for (const c of (s.capacidades || [])) for (const fn of c.funcs) for (const x of U.textoPlano(fn.actor).split(/,|;| y |\/| o /)) { const t = x.trim().replace(/\.$/, ''); if (t && t.length < 40 && /^[A-ZÁÉÍÓÚÑ]/.test(t)) frec.set(t, (frec.get(t) || 0) + 1); }
  const actores = [...frec.entries()].sort((p, q) => q[1] - p[1]).slice(0, 8).map(([t]) => t);
  if (actores.length) {
    const u = container(LX, y, MW, 'Usuarios (actores declarados en los specs)', COL.cyan, (ix, iy, w) => grid(ix, iy, w, actores.map(t => ({ title: t })), Math.min(8, actores.length), { chip: true, stroke: COL.cyan, gap: 8 }), { fill: COL.white, sw: 1.6 });
    body += u.s; y += u.h; body += flecha(`M${LX + MW / 2} ${y} L${LX + MW / 2} ${y + 44}`, COL.gray, { marker: 'g-fin' }); y += 46;
  }
  if (a.frontend) {
    const fe = a.frontend; const stackF = (f.stack.frontend || []).join(' · ');
    const carpetas = (a.frontendCarpetas || []).map(c => ({ title: c.nombre + ' · ' + c.archivos }));
    const r = container(LX, y, MW, 'Frontend · ' + (stackF || fe.marco) + ' · ' + fe.rutas + ' rutas de pantalla', COL.cyan, (ix, iy, w) => {
      let ss = '', yy = iy;
      if (fe.piezas.length) { const g = grid(ix, yy, w, fe.piezas.map(p => ({ title: p.titulo, lines: p.lineas })), Math.min(5, fe.piezas.length), { stroke: COL.cyan, gap: 10 }); ss += g.s; yy += g.h + 16; }
      if (carpetas.length) { ss += text(ix, yy + 6, 'Carpetas de pantallas (' + carpetas.length + ') · archivos por carpeta', { fs: 13, fw: 700, fill: COL.gray, anchor: 'start' }); yy += 16; const g = grid(ix, yy, w, carpetas, 7, { chip: true, stroke: COL.cyan, gap: 8, rowGap: 7 }); ss += g.s; yy += g.h; }
      return { s: ss, h: yy - iy };
    });
    body += r.s; obs.push({ id: 'fe', x: LX, y, w: MW, h: r.h }); y += r.h;
    body += flecha(`M${LX + MW / 2} ${y} L${LX + MW / 2} ${y + 50}`, COL.gray, { marker: 'g-fin' }) + rotulo(LX + MW / 2 + 12, y + 30, fe.llamaApi, { anchor: 'start', w: 300 }); y += 52;
  }
  const b = a.backend; const apiY = y; let apiH = 0;
  if (b) {
    const titulo = 'API · ' + ((f.stack.backend || []).join(' · ') || b.marco) + (b.prefijo ? ' · prefijo /' + b.prefijo : '') + ' · ' + b.controllers + ' routers · ' + b.endpoints + ' endpoints · ' + b.servicios + ' servicios';
    const r = container(LX, y, MW, titulo, COL.navy, (ix, iy, w) => {
      let ss = '', yy = iy;
      if (b.pipeline.length) { ss += text(ix, yy + 4, 'Recorrido de cada petición', { fs: 13, fw: 700, fill: COL.gray, anchor: 'start' }); yy += 14; const g = grid(ix, yy, w, b.pipeline.map(p => ({ title: p.titulo, lines: p.lineas })), Math.min(9, b.pipeline.length), { stroke: COL.navy, gap: 8, fs: 12 }); ss += g.s; yy += g.h + 18; }
      const BW = 152, BH = 54, GX = 12, PAD = 12, TOP = 34;
      const doms = a.dominios.map(d => { const n = d.modulos.length; const maxC = Math.floor((w - 2 * PAD + GX) / (BW + GX)); const cols = Math.max(1, Math.min(n, maxC, Math.ceil(Math.sqrt(n * 2.4)))); return { d, cols, rows: Math.ceil(n / cols), w: cols * BW + (cols - 1) * GX + 2 * PAD }; });
      doms.forEach(o => { o.h = TOP + o.rows * BH + (o.rows - 1) * 10 + PAD; });
      const filas = []; let cur = [], cw = 0; for (const o of doms) { if (cur.length && cw + 16 + o.w > w) { filas.push(cur); cur = []; cw = 0; } cur.push(o); cw += (cur.length > 1 ? 16 : 0) + o.w; } if (cur.length) filas.push(cur);
      for (const fila of filas) {
        let xx = ix; const fh = Math.max(...fila.map(o => o.h)); const extra = (w - fila.reduce((p, o) => p + o.w, 0) - 16 * (fila.length - 1)) / fila.length;
        for (const o of fila) {
          const ow = o.w + extra; const cols = o.cols; const bw = (ow - 2 * PAD - (cols - 1) * GX) / cols;
          ss += `<g class="dom-g" data-goto-cx="${X(o.d.nombre)}" tabindex="0" role="link" aria-label="Ver las conexiones del bloque ${X(o.d.nombre)}" data-tip="${X('Bloque ' + o.d.nombre + ' · ' + o.d.modulos.length + ' módulos\nClic: ver sus conexiones')}">` + rect(xx, yy, ow, fh, { rx: 8, fill: COL.white, stroke: COL.navy, sw: 1.4 }) + text(xx + 12, yy + 22, o.d.nombre + ' (' + o.d.modulos.length + ')', { fs: 13.5, fw: 700, fill: COL.navy, anchor: 'start', w: ow - 24 }) + '</g>';
          o.d.modulos.forEach((id, i) => {
            const m = a.modulos.find(z => z.id === id); const cx = xx + PAD + (i % cols) * (bw + GX), cy = yy + TOP + Math.floor(i / cols) * (BH + 10);
            const ep = m.controladores.reduce((p, c) => p + c.endpoints.length, 0); const L = V.wrap(m.nombre, bw - 12, true, 12).slice(0, 2);
            ss += `<g class="nd-g" data-goto="arq-mod-${X(id)}" tabindex="0" role="link" aria-label="${X('Ver la arquitectura del módulo ' + m.nombre)}" data-tip="${X(tipNodo(m, a) + '\nClic: ver su diagrama')}">` + rect(cx, cy, bw, BH, { fill: COL.white, stroke: COL.navy, sw: 1.3 }) +
              L.map((l, k) => text(cx + bw / 2, cy + (L.length > 1 ? 17 : 22) + k * 14, l, { fs: 12, fw: 700, w: bw - 10 })).join('') + text(cx + bw / 2, cy + BH - 8, ep + ' endpoints · ' + m.tablas.length + ' tablas', { fs: 11, fill: COL.gray, w: bw - 10 }) + '</g>';
          });
          xx += ow + 16;
        }
        yy += fh + 16;
      }
      const com = (a.comunes || []).slice(0, 10).map(c => path.posix.basename(c.archivo).replace(/\.\w+$/, ''));
      const lineas = [];
      if (com.length) lineas.push('Piezas comunes más usadas: ' + com.join(' · '));
      if (b.tareas) lineas.push(b.tareas + ' tareas programadas o temporizadores en segundo plano');
      if (lineas.length) { const c2 = card(ix, yy, w, 'Piezas compartidas por los módulos', lineas, { stroke: COL.gray, fill: COL.paper, dash: true }); ss += c2.s; yy += c2.h; } else yy -= 16;
      return { s: ss, h: yy - iy };
    });
    body += r.s; apiH = r.h; obs.push({ id: 'api', x: LX, y, w: MW, h: r.h }); y += r.h;
  }
  const d = a.datos;
  if (d && (d.motor || d.tablas.length)) {
    body += flecha(`M${LX + MW / 2} ${y} L${LX + MW / 2} ${y + 50}`, COL.gray, { marker: 'g-fin' }) + rotulo(LX + MW / 2 + 12, y + 30, 'consultas y transacciones', { anchor: 'start', w: 260 }); y += 52;
    const porDom = {}; for (const t of d.tablas) { const m = a.modulos.find(z => z.id === t.modulo); const k = m ? m.dominio : 'Sin módulo (solo migraciones)'; porDom[k] = (porDom[k] || 0) + 1; }
    const items = [{ title: d.tablas.length + ' tablas', lines: [(d.entidades || 0) + ' con entidad en el código · ' + d.tablas.filter(t => !t.entidad).length + ' solo en migraciones', d.tablas.reduce((p, t) => p + t.fks.length, 0) + ' relaciones (claves foráneas)'] },
      { title: (d.migraciones || 0) + ' migraciones versionadas', lines: [d.orm ? 'Acceso a datos: ' + d.orm : 'Sin ORM declarado'] },
      { title: 'Tablas por bloque', lines: Object.entries(porDom).sort((p, q) => q[1] - p[1]).slice(0, 4).map(([k, v]) => k + ': ' + v) }];
    const r = container(LX, y, MW, 'Datos · ' + (d.motor || 'motor no declarado') + (d.orm ? ' · ' + d.orm : ''), COL.magenta, (ix, iy, w) => grid(ix, iy, w, items, 3, { stroke: COL.magenta, gap: 10 }));
    body += r.s; obs.push({ id: 'db', x: LX, y, w: MW, h: r.h }); y += r.h;
  }
  let ry = 20; let rs = '';
  const panel = (titulo, color, items, dash) => { const p = container(RX, ry, RW, titulo, color, (ix, iy, w) => { let ss = '', yy = iy; for (const it of items) { const c2 = card(ix, yy, w, it.title, it.lines, { stroke: color, dash: dash ? '5 4' : false, fs: 12 }); ss += c2.s; yy += c2.h + 8; } return { s: ss, h: yy - iy - 8 }; }, { fill: COL.white, sw: 1.8, dash: dash ? '7 5' : false }); rs += p.s; const out = { y: ry, h: p.h }; ry += p.h + 24; return out; };
  let pSeg = null, pExt = null;
  if (b) {
    const sg = b.seguridad; const it = [];
    if (sg.globales.length) it.push({ title: 'Autenticación en todas las rutas', lines: [sg.globales.join(' · ')] });
    const otros = sg.guards.filter(g => !sg.globales.some(x => g.startsWith(x + ' '))).slice(0, 4); if (otros.length) it.push({ title: 'Control por ruta', lines: otros });
    if (sg.publicos) it.push({ title: sg.publicos + ' endpoints públicos', lines: ['sin token de sesión (inicio de sesión, salud, etc.)'] });
    if (sg.apiKey) it.push({ title: sg.apiKey + ' endpoints con API key', lines: ['para sistemas que llaman al API'] });
    if (a.frontend && a.frontend.idp) it.push({ title: 'Proveedor de identidad (OIDC)', lines: ['usado por el frontend para el inicio de sesión'] });
    if (it.length) pSeg = panel('Seguridad', COL.green, it, false);
  }
  if (a.externos.length) pExt = panel('Sistemas externos (' + a.externos.length + ')', COL.orange, a.externos.map(e => { const ent = a.conexiones.filter(c => c.de === e.id).map(c => nombreDe(a, c.a)), sal = a.conexiones.filter(c => c.a === e.id).map(c => nombreDe(a, c.de)); const it = (a.integ || []).find(x => x.id === e.id);
    const det = it ? it.flujos.flatMap(fl => [(fl.sentido === 'sale' ? 'Sale · ' : 'Entra · ') + fl.que, 'Cómo: ' + fl.como + (fl.cuando ? ' · ' + fl.cuando : '')]).slice(0, 8) : [];
    return { title: e.nombre, lines: det.length ? det : [sal.length ? 'lo llama: ' + sal.slice(0, 3).join(', ') : '', ent.length ? 'llama a: ' + ent.slice(0, 3).join(', ') : ''].filter(Boolean) }; }), true);
  const dep = (f.despliegue || []);
  if (dep.length) { const tipos = {}; for (const p of dep) { const n = path.posix.basename(p); const k = /docker/i.test(n) ? 'Contenedores' : /pipelines?|\.gitlab-ci|workflows|Jenkinsfile/i.test(p) ? 'Pipelines de CI/CD' : /\.(bicep|tf)$|azuredeploy|Chart\.yaml|k8s|helm/i.test(p) ? 'Infraestructura como código' : /web\.config/i.test(n) ? 'Servidor web (web.config)' : 'Otros'; (tipos[k] = tipos[k] || []).push(n); } panel('Despliegue (' + dep.length + ' archivos)', COL.gray, Object.entries(tipos).map(([k, v]) => ({ title: k, lines: [[...new Set(v)].slice(0, 3).join(' · ')] })), true); }
  if (pExt && b) { const yy = Math.max(apiY + 60, Math.min(pExt.y + 40, apiY + apiH - 40)); body += flecha(`M${LX + MW} ${yy} L${RX - 6} ${yy}`, COL.orange, { dash: '6 4', marker: 'g-mk-ext' }) + rotulo(LX + MW + GAP / 2, yy - 22, 'HTTP · detalle', { w: GAP - 4 }) + rotulo(LX + MW + GAP / 2, yy - 8, 'en el panel →', { w: GAP - 4 }); }
  if (pSeg && a.frontend && a.frontend.idp && obs[0]) { const fy = obs.find(o => o.id === 'fe'); if (fy) { const yy = Math.min(fy.y + 40, pSeg.y + pSeg.h - 20); body += flecha(`M${LX + MW} ${yy} L${RX - 6} ${yy}`, COL.green, { dash: '6 4', marker: 'g-fin' }); } }
  const W = RX + RW + 20, H = Math.max(y, ry) + 20;
  return svgWrap(W, H, 'Arquitectura general del sistema por capas', body + rs, 'class="arq-general" data-kind="capas"', 'g-');
}

function ordenarPorAfinidad(ids, peso) {
  if (ids.length < 3) return ids.slice(); const resto = new Set(ids); const grado = id => ids.reduce((p, o) => p + (peso(id, o) || 0), 0);
  let act = ids.slice().sort((p, q) => grado(q) - grado(p))[0]; const out = [act]; resto.delete(act);
  while (resto.size) { let best = null, bs = -1; for (const r of resto) { const sc = out.reduce((p, o) => p + peso(r, o), 0) * 10 + grado(r) * 0.01; if (sc > bs) { bs = sc; best = r; } } out.push(best); resto.delete(best); }
  return out;
}
function conexiones(a) {
  const BW = 156, BH = 48, VC = 84, HC = 70, PAD = 32, TOP = 48, DGX = 80, DGY = 86, MAXW = 1900;
  const pesos = {}; for (const c of a.conexiones) { const k = [c.de, c.a].sort().join('|'); pesos[k] = (pesos[k] || 0) + c.n; }
  const peso = (x, y) => pesos[[x, y].sort().join('|')] || 0;
  const doms = a.dominios.map(d => { const n = d.modulos.length; const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * 1.8)), 7)); const rows = Math.ceil(n / cols); return { d, ids: ordenarPorAfinidad(d.modulos, peso), cols, rows, w: cols * BW + (cols - 1) * VC + 2 * PAD, h: TOP + rows * BH + (rows - 1) * HC + PAD }; });
  const pesoDom = (p, q) => p.d.modulos.reduce((s1, x) => s1 + q.d.modulos.reduce((s2, y) => s2 + peso(x, y), 0), 0);
  const ordenD = []; const restoD = doms.slice().sort((p, q) => q.d.modulos.length - p.d.modulos.length);
  if (restoD.length) ordenD.push(restoD.shift()); while (restoD.length) { restoD.sort((p, q) => ordenD.reduce((s, o) => s + pesoDom(q, o), 0) - ordenD.reduce((s, o) => s + pesoDom(p, o), 0)); ordenD.push(restoD.shift()); }
  const filas = []; let cur = [], cw = 0; for (const o of ordenD) { if (cur.length && cw + DGX + o.w > MAXW) { filas.push(cur); cur = []; cw = 0; } cur.push(o); cw += (cur.length > 1 ? DGX : 0) + o.w; } if (cur.length) filas.push(cur);
  const anchoMax = Math.max(...filas.map(fl => fl.reduce((p, o) => p + o.w, 0) + DGX * (fl.length - 1)));
  const cajas = {}; let y = 30; let doml = ''; const obs = [];
  for (const fl of filas) {
    let x = 30; const fh = Math.max(...fl.map(o => o.h));
    for (const o of fl) {
      o.x = x; o.y = y;
      doml += `<g class="dom" data-block="${X(o.d.nombre)}" tabindex="0" role="button" aria-label="${X('Bloque ' + o.d.nombre)}" data-tip="${X('Bloque ' + o.d.nombre + ' · ' + o.d.modulos.length + ' módulos\nClic: ver solo sus conexiones (Mayús o Ctrl suma)')}">` + rect(x, y, o.w, fh, { rx: 9, fill: COL.white, stroke: COL.navy, sw: 1.5 }) + text(x + 14, y + 27, o.d.nombre, { fs: 15, fw: 700, fill: COL.navy, anchor: 'start', w: o.w - 28 }) + '</g>';
      obs.push(['t:' + o.d.nombre, 'title', x + 8, y + 8, Math.min(o.w - 16, o.d.nombre.length * 9 + 20), 28]);
      // Del centro hacia afuera: el módulo más conectado queda al centro y sus afines alrededor.
      const pos = []; for (let r = 0; r < o.rows; r++) for (let q = 0; q < o.cols; q++) pos.push([r, q]);
      const cr = (o.rows - 1) / 2, cq = (o.cols - 1) / 2; pos.sort((p1, p2) => (Math.abs(p1[0] - cr) * 1.6 + Math.abs(p1[1] - cq)) - (Math.abs(p2[0] - cr) * 1.6 + Math.abs(p2[1] - cq)) || p1[0] - p2[0] || p1[1] - p2[1]);
      o.ids.forEach((id, i) => { const [r, q] = pos[i]; cajas[id] = { x: x + PAD + q * (BW + VC), y: y + TOP + r * (BH + HC), w: BW, h: BH }; });
      x += o.w + DGX;
    }
    y += fh + DGY;
  }
  const EX = 30 + anchoMax + 110, EW = 230; let ey = 30; let extl = '';
  if (a.externos.length) {
    obs.push(['t:ext', 'title', EX, ey, EW, 26]); extl += text(EX, ey + 18, 'Sistemas externos', { fs: 15, fw: 700, fill: COL.orange, anchor: 'start' }); ey += 44;
    for (const e of a.externos) { cajas[e.id] = { x: EX, y: ey, w: EW, h: 46 }; ey += 46 + 40; }
  }
  const W = (a.externos.length ? EX + EW : 30 + anchoMax) + 40, H = Math.max(y - DGY + 30, ey) + 20;
  const R = new Router(W, H); for (const o of obs) R.addBox(o[0], { x: o[2], y: o[3], w: o[4], h: o[5] }, o[1]); for (const [id, r] of Object.entries(cajas)) R.addBox(id, r, 'mod');
  const lista = a.conexiones.filter(c => cajas[c.de] && cajas[c.a]).map((c, i) => Object.assign({ i }, c));
  const dist = c => Math.abs(cajas[c.de].x - cajas[c.a].x) + Math.abs(cajas[c.de].y - cajas[c.a].y);
  const rutas = []; let fallidas = 0;
  for (const c of lista.sort((p, q) => dist(p) - dist(q) || q.n - p.n)) { let pts = R.route(c.de, c.a); if (!pts) pts = R.route(c.de, c.a, { hug: 0, used: 2, bend: 5 }); if (!pts) { fallidas++; continue; } rutas.push({ c, pts, s: c.de, d: c.a }); }
  const obst = R.obstacles.map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h, id: o.id, kind: o.kind }));
  const rot = colocarRotulos(rutas, obst, W, H, e => e.c.corto);
  const ver = verificarRutas(rutas, obst);
  let aristas = ''; for (const e of rutas) aristas += grupoArista(e.c, caminoRedondeado(e.pts), e.pts, 'cx-', e.rotulo, a, 0.8);
  let nodos = '';
  const nucleo = a.modulos.map(m => [m.id, a.conexiones.filter(c => c.de === m.id || c.a === m.id).reduce((p, c) => p + c.n, 0)]).sort((p, q) => q[1] - p[1])[0];
  for (const m of a.modulos) {
    const b = cajas[m.id]; if (!b) continue; const prin = nucleo && nucleo[0] === m.id && nucleo[1] > 0;
    const L = V.wrap(m.nombre, BW - 12, true, 12.5).slice(0, 2); const ep = m.controladores.reduce((p, c) => p + c.endpoints.length, 0);
    nodos += `<g class="nd" data-id="${X(m.id)}" data-goto="arq-mod-${X(m.id)}" tabindex="0" role="button" aria-pressed="false" aria-label="${X(m.nombre + ': ver sus conexiones')}" data-tip="${X(tipNodo(m, a) + '\nClic: dejar solo sus conexiones · segundo clic: abrir su diagrama')}">` + rect(b.x, b.y, b.w, b.h, { fill: prin ? COL.navy : COL.white, stroke: COL.navy, sw: 1.7 }) +
      L.map((l, k) => text(b.x + b.w / 2, b.y + (L.length > 1 ? 18 : 23) + k * 14.5, l, { fs: 12.5, fw: 700, fill: prin ? COL.white : COL.ink, w: BW - 10 })).join('') + text(b.x + b.w / 2, b.y + b.h - 7, ep + ' endpoints · ' + m.tablas.length + ' tablas', { fs: 11, fill: prin ? COL.white : COL.gray, w: BW - 10 }) + '</g>';
  }
  for (const e of a.externos) { const b = cajas[e.id]; nodos += `<g class="nd nd-ext" data-id="${X(e.id)}" tabindex="0" role="button" aria-pressed="false" aria-label="${X(e.nombre)}" data-tip="${X(e.nombre + '\nSistema externo · clic: ver sus conexiones')}">` + rect(b.x, b.y, b.w, b.h, { fill: COL.paper, stroke: COL.orange, sw: 1.7, dash: '6 4' }) + V.wrap(e.nombre, EW - 14, true, 12.5).slice(0, 2).map((l, k, arr) => text(b.x + b.w / 2, b.y + (arr.length > 1 ? 19 : 28) + k * 15, l, { fs: 12.5, fw: 700, w: EW - 12 })).join('') + '</g>'; }
  const obsAttr = X(JSON.stringify(R.obstacles.map(o => [o.id, o.kind, o.x, o.y, o.w, o.h])));
  const cnt = {}; for (const c of a.conexiones) cnt[c.tipo] = (cnt[c.tipo] || 0) + 1;
  const ocultos = Object.keys(TIPOS).filter(k => cnt[k] && k !== tipoInicial(cnt)).join(',');
  const svg = svgWrap(W, H, 'Conexiones entre todos los módulos del sistema', doml + extl + aristas + nodos, `class="cx" data-kind="general" data-cxid="cx-general" data-hide="${ocultos}" data-default-hide="${ocultos}" data-obs="${obsAttr}"`, 'cx-');
  return { svg, panel: panelGeneral(a, cnt), leyenda: leyenda(cnt), checks: { conexiones: a.conexiones.length, dibujadas: rutas.length, fallidas, cruces: ver.cruces, cruces_ejemplo: ver.lista, rotulos: rot.puestos, rotulos_ocultos: rot.ocultos }, W, H };
}
function leyenda(cnt) {
  return '<div class="leyenda cxctl">' + Object.keys(TIPOS).filter(k => cnt[k]).map(k => '<span class="cxitem">' + muestra(k) + X(TIPOS[k].nombre) + ' (' + cnt[k] + ')</span>').join('') +
    '<span class="cxhint">El grosor crece con la cantidad. Pasa el cursor (o toca) una flecha o una caja para ver el detalle; un clic en una caja deja solo sus conexiones.</span></div>';
}
const chipChk = (texto, attr, marcado, cls) => `<label class="cxchip${cls ? ' ' + cls : ''}"><input type="checkbox" ${attr}${marcado ? ' checked' : ''}><span>${texto}</span></label>`;
const paso = (n, t, ayuda, inner, cls) => `<section class="cxsec${cls ? ' ' + cls : ''}"><h5><b>${n}</b>${t}</h5>${ayuda ? `<p class="cxsub">${ayuda}</p>` : ''}${inner}</section>`;
const tipoInicial = cnt => (cnt.cod ? 'cod' : Object.keys(TIPOS).find(k => cnt[k]) || 'cod');
function panelGeneral(a, cnt) {
  const ini = tipoInicial(cnt);
  const tipos = Object.keys(TIPOS).filter(k => cnt[k]).map(k => chipChk(muestra(k) + '<em>' + X(TIPOS[k].corto) + '</em><small>' + cnt[k] + '</small>', `data-cx="${k}"`, k === ini, 'cxtype')).join('');
  const bloques = a.dominios.map(d => chipChk(X(d.nombre), `data-b="${X(d.nombre)}"`, false, 'cxblk')).join('');
  const lista = a.dominios.map(d => '<div class="cxgrp"><div class="cxg">' + X(d.nombre) + '</div><div class="cxmods">' + d.modulos.map(id => chipChk(X(nombreDe(a, id)), `data-m="${X(id)}"`, false, 'cxmod')).join('') + '</div></div>').join('') +
    (a.externos.length ? '<div class="cxgrp"><div class="cxg">Sistemas externos</div><div class="cxmods">' + a.externos.map(e => chipChk(X(e.nombre), `data-m="${X(e.id)}"`, false, 'cxmod')).join('') + '</div></div>' : '');
  const alc = (v, t, d, chk) => `<label class="cxopt"><input type="radio" name="alcance-cx-general" data-scope="${v}"${chk ? ' checked' : ''}><span><strong>${t}</strong><small>${d}</small></span></label>`;
  return `<details class="cxpanel" data-open="0" data-testid="reporte-arq-filtro"><summary>Filtrar conexiones <span class="cxhelp">módulos o bloques, tipos y alcance</span><span class="cxcount">${cnt[ini] || 0} conexiones visibles de ${a.conexiones.length}</span></summary><div class="cxbody"><div class="cxcols">` +
    paso(1, '¿De qué módulos o bloques?', 'Marca uno o varios (o haz clic en las cajas del diagrama; con Mayús o Ctrl se suman). Sin marcar nada se ven todos los módulos.', '<div class="cxchips">' + bloques + '</div><input class="cxsearch" type="search" placeholder="Buscar un módulo…" aria-label="Buscar módulo"><div class="cxlist">' + lista + '</div>', 'cxwide') +
    '<div class="cxside">' + paso(2, '¿Qué tipo de conexión?', 'Cada tipo tiene su color y su trazo. Al abrir, solo está marcado «' + X(TIPOS[ini].corto) + '»; marca otros para sumarlos.', '<div class="cxchips cxcol">' + tipos + '</div>') +
    paso(3, '¿Cuáles mostrar de lo elegido?', 'Se aplica cuando hay módulos o bloques marcados.', '<div class="cxopts">' + alc('all', 'Todas', 'Las que entran o salen de lo elegido', true) + alc('between', 'Solo entre sí', 'Únicamente las que unen a los elegidos', false) + alc('out', 'Solo con el resto', 'Las que van de lo elegido al resto del sistema', false) + '</div>') + '</div></div>' +
    '<div class="cxbtns"><button type="button" class="cxall" data-testid="reporte-arq-ver-todo">Ver todos los tipos</button><button type="button" class="cxclear">Restablecer filtros</button></div></div></details>';
}

function porModulo(a, m, idx) {
  const pref = 'm' + idx + '-'; const id = m.id;
  const sal = a.conexiones.filter(c => c.de === id), ent = a.conexiones.filter(c => c.a === id);
  const vecDer = [...new Set(sal.map(c => c.a))], vecIzq = [...new Set(ent.map(c => c.de))].filter(v => !vecDer.includes(v));
  // Un carril por flecha en cada canal: si no, con muchos vecinos las flechas rodean el centro.
  const nIzq = ent.filter(c => vecIzq.includes(c.de)).length, nDer = sal.length + ent.filter(c => vecDer.includes(c.de)).length;
  const SW = 236, CWID = 520, LX = 20, CHL = Math.min(900, Math.max(170, 60 + 12 * nIzq)), CHR = Math.min(1100, Math.max(190, 60 + 12 * nDer));
  const CX = LX + SW + CHL, RX = CX + CWID + CHR; let body = '';
  const obs = []; const cajas = {};
  let y = 56; const ep = m.controladores.reduce((p, c) => p + c.endpoints.length, 0);
  const hayFE = m.paginas.length || sal.some(c => c.tipo === 'http');
  if (hayFE) {
    const pags = m.paginas.slice(0, 10).map(p => p.ruta + ' — ' + p.componente); if (m.paginas.length > 10) pags.push('y ' + (m.paginas.length - 10) + ' rutas más');
    const c2 = card(CX, y, CWID, 'Frontend · ' + m.paginas.length + (m.paginas.length === 1 ? ' pantalla' : ' pantallas'), pags.length ? pags : ['sin pantallas propias'], { stroke: COL.cyan, sw: 2, left: true, fs: 12.5 });
    body += c2.s; cajas.fe = { x: CX, y, w: CWID, h: c2.h }; y += c2.h + 62;
    body += flecha(`M${CX + CWID / 2} ${cajas.fe.y + cajas.fe.h} L${CX + CWID / 2} ${y - 2}`, COL.gray, { marker: pref + 'fin' }) + rotulo(CX + CWID / 2 + 10, cajas.fe.y + cajas.fe.h + 34, 'HTTP', { anchor: 'start', w: 120 });
  }
  const lApi = [];
  for (const c of m.controladores.slice(0, 7)) lApi.push(c.clase + (c.base ? ' · /' + c.base : '') + ' · ' + c.endpoints.length + ' endpoints');
  if (m.controladores.length > 7) lApi.push('y ' + (m.controladores.length - 7) + ' routers más');
  if (m.servicios.length) lApi.push('Servicios: ' + m.servicios.slice(0, 5).join(', ') + (m.servicios.length > 5 ? ' +' + (m.servicios.length - 5) : ''));
  if (m.tareas.length) lApi.push('Tareas: ' + m.tareas.slice(0, 2).map(t => t.clase + ' ' + t.disparo).join(' · '));
  const gd = {}; for (const c of m.controladores) for (const e of c.endpoints) for (const g of e.guards) gd[g] = (gd[g] || 0) + 1;
  const pub = m.controladores.reduce((p, c) => p + c.endpoints.filter(e => e.publico).length, 0);
  if (Object.keys(gd).length || pub) lApi.push('Protección: ' + Object.entries(gd).map(([g, n]) => g + ' ×' + n).slice(0, 3).join(', ') + (pub ? (Object.keys(gd).length ? ' · ' : '') + pub + ' públicos' : ''));
  // Cajas más altas cuando llegan muchas flechas: más puntos de anclaje en su borde.
  const nApi = sal.filter(c => !(c.tipo === 'http' && hayFE)).length + ent.filter(c => c.tipo !== 'tab').length, nDb = ent.filter(c => c.tipo === 'tab').length;
  const alto = (t, l, o2, n) => { const c0 = card(CX, y, CWID, t, l, o2); const hmin = Math.min(560, 9 * n); return hmin > c0.h ? card(CX, y, CWID, t, l, Object.assign({}, o2, { h: hmin })) : c0; };
  const c3 = alto('API · ' + ep + ' endpoints', lApi.length ? lApi : ['sin routers propios'], { stroke: COL.navy, sw: 2.2, left: true, fs: 12.5 }, nApi);
  body += c3.s; cajas.api = { x: CX, y, w: CWID, h: c3.h }; y += c3.h + 62;
  const ajenas = [...new Set(sal.filter(c => c.tipo === 'tab').map(c => c.detalle.split(': ')[1] || '').join(', ').split(/,\s*/).filter(Boolean).map(t => t.replace(/\.\s.*$/, '')))].slice(0, 6);
  const lDb = []; for (let i = 0; i < m.tablas.length; i += 3) lDb.push(m.tablas.slice(i, i + 3).join(' · ')); if (lDb.length > 6) { lDb.splice(6); lDb.push('y ' + (m.tablas.length - 18) + ' tablas más'); }
  if (ajenas.length) lDb.push('Usa tablas de otros módulos: ' + ajenas.join(', '));
  body += flecha(`M${CX + CWID / 2} ${cajas.api.y + cajas.api.h} L${CX + CWID / 2} ${y - 2}`, COL.gray, { marker: pref + 'fin' }) + rotulo(CX + CWID / 2 + 10, cajas.api.y + cajas.api.h + 34, 'consultas', { anchor: 'start', w: 120 });
  const c4 = alto('Datos · ' + m.tablas.length + (m.tablas.length === 1 ? ' tabla propia' : ' tablas propias'), lDb.length ? lDb : ['sin tablas propias'], { stroke: COL.magenta, sw: 2, left: true, fs: 12.5 }, nDb);
  body += c4.s; cajas.db = { x: CX, y, w: CWID, h: c4.h }; y += c4.h;
  if (m.comunes.length) { y += 24; const c5 = card(CX, y, CWID, 'Piezas comunes que usa', [m.comunes.slice(0, 8).map(c => path.posix.basename(c).replace(/\.\w+$/, '')).join(' · ')], { stroke: COL.gray, dash: true, fill: COL.paper, left: true, fs: 12 }); body += c5.s; obs.push(['comunes', 'card', CX, y, CWID, c5.h]); y += c5.h; }
  const yCentro = y;
  const columna = (x, titulo, ids) => {
    let yy = 20; let s = text(x, yy + 18, titulo, { fs: 14, fw: 700, fill: COL.navy, anchor: 'start', w: SW }); obs.push(['h:' + titulo, 'title', x, yy, SW, 26]); yy += 40;
    for (const v of ids) {
      const ext = v.startsWith('x:'); const nm = nombreDe(a, v); const L = V.wrap(nm, SW - 14, true, 12.5).slice(0, 2); const h = 20 + L.length * 15;
      const mm = ext ? null : a.modulos.find(z => z.id === v);
      s += `<g class="nd${ext ? ' nd-ext' : ''}" data-id="${X(v)}"${ext ? '' : ` data-goto="arq-mod-${X(v)}"`} tabindex="0" role="button" aria-label="${X(nm)}" data-tip="${X(ext ? nm + '\nSistema externo' : tipNodo(mm, a) + '\nClic: resaltar · segundo clic: abrir su diagrama')}">` + rect(x, yy, SW, h, { fill: ext ? COL.paper : COL.white, stroke: ext ? COL.orange : COL.navy, sw: 1.6, dash: ext ? '6 4' : false }) + L.map((l, k) => text(x + SW / 2, yy + 22 + k * 15, l, { fs: 12.5, fw: 700, w: SW - 12 })).join('') + '</g>';
      cajas[v] = { x, y: yy, w: SW, h }; yy += h + 22;
    }
    return { s, h: yy };
  };
  const izq = columna(LX, vecIzq.length ? 'Lo usan (' + vecIzq.length + ')' : 'Nadie lo usa directamente', vecIzq);
  const der = columna(RX, vecDer.length ? 'Usa a (' + vecDer.length + ')' : 'No usa otros módulos', vecDer);
  body += izq.s + der.s;
  body += text(CX, 30, m.nombre + ' · ' + m.dominio, { fs: 16, fw: 700, fill: COL.navy, anchor: 'start', w: CWID }); obs.push(['h:centro', 'title', CX, 10, CWID, 28]);
  const W = RX + SW + 20, H = Math.max(yCentro, izq.h, der.h) + 24;
  const R = new Router(W, H); for (const o of obs) R.addBox(o[0], { x: o[2], y: o[3], w: o[4], h: o[5] }, o[1]); for (const [k, r] of Object.entries(cajas)) R.addBox(k, r, 'mod');
  const capa = (c, propio) => { if (c.tipo === 'http') return propio === 'sale' ? (cajas.fe ? 'fe' : 'api') : 'api'; if (c.tipo === 'tab') return propio === 'sale' ? 'api' : 'db'; return 'api'; };
  const rutas = []; let fallidas = 0;
  for (const c of sal.concat(ent)) { const s0 = c.de === id ? capa(c, 'sale') : c.de; const d0 = c.a === id ? capa(c, 'entra') : c.a; let pts = R.route(s0, d0); if (!pts) pts = R.route(s0, d0, { hug: 0, used: 2, bend: 5 }); if (!pts) { fallidas++; continue; } rutas.push({ c, pts, s: s0, d: d0 }); }
  const obst = R.obstacles.map(o => ({ x: o.x, y: o.y, w: o.w, h: o.h, id: o.id, kind: o.kind }));
  colocarRotulos(rutas, obst, W, H, e => e.c.corto); const ver = verificarRutas(rutas, obst);
  let aristas = ''; for (const e of rutas) aristas += grupoArista(e.c, caminoRedondeado(e.pts), e.pts, pref, e.rotulo, a);
  const svg = svgWrap(W, H, 'Arquitectura del módulo ' + m.nombre + ' y sus conexiones', body + aristas, `class="cx" data-kind="mod" data-self="${X(id)}" data-cxid="cx-${X(id)}" data-hide="" data-nbhide=""`, pref);
  const tc = {}; for (const c of sal.concat(ent)) tc[c.tipo] = (tc[c.tipo] || 0) + 1; const vec = vecIzq.concat(vecDer);
  const panel = (sal.length + ent.length) ? `<details class="cxpanel" data-open="0"><summary>Filtrar conexiones <span class="cxhelp">tipos y vecinos</span><span class="cxcount">${sal.length + ent.length} conexiones visibles de ${sal.length + ent.length}</span></summary><div class="cxbody"><div class="cxcols">` +
    paso(1, 'Vecinos (' + vec.length + ')', 'Desmarca los que no quieras ver.', '<div class="cxlist"><div class="cxmods">' + vec.map(v => chipChk(X(nombreDe(a, v)), `data-nb="${X(v)}"`, true, 'cxmod')).join('') + '</div></div>', 'cxwide') +
    '<div class="cxside">' + paso(2, 'Tipos de conexión', '', '<div class="cxchips cxcol">' + Object.keys(TIPOS).filter(k => tc[k]).map(k => chipChk(muestra(k) + '<em>' + X(TIPOS[k].corto) + '</em><small>' + tc[k] + '</small>', `data-cx="${k}"`, true, 'cxtype')).join('') + '</div>') + '</div></div>' +
    '<div class="cxbtns"><button type="button" class="cxall">Mostrar todo</button></div></div></details>' : '';
  return { svg, panel, leyenda: leyenda(tc), checks: { conexiones: sal.length + ent.length, fallidas, cruces: ver.cruces, cruces_ejemplo: ver.lista } };
}

function ejecutar(o) {
  const salida = path.resolve(o.salida || 'reporte-ejecutivo'); const datos = path.join(salida, 'datos');
  const a = U.leerJson(path.join(datos, 'arquitectura.json'), null); if (!a) U.salir('No existe ' + path.join(datos, 'arquitectura.json') + '. Corre antes: node scripts/extraer.js --repo <proyecto> --salida ' + salida);
  const f = U.leerJson(path.join(datos, 'fuentes.json'), {}); const s = U.leerJson(path.join(datos, 'specs.json'), { capacidades: [] });
  const t0 = Date.now();
  a.integ = require('./_integraciones').fusionar(U.leerJson(path.join(datos, 'integraciones.json'), []), (((U.leerJson(path.join(salida, 'contenido.json'), {}) || {}).arquitectura) || {}).integraciones || {});
  for (const c of a.conexiones) if (c.tipo === 'ext') {
    const e = a.integ.find(x => x.id === c.a || x.id === c.de); if (!e) continue;
    const fl = e.flujos.filter(x => (c.a === e.id ? x.sentido === 'sale' : x.sentido === 'entra') && (!x.modulo || x.modulo === nombreDe(a, c.a === e.id ? c.de : c.a)));
    if (fl.length) c.detalle = (c.detalle ? c.detalle + '\n' : '') + fl.map(x => ['Qué: ' + x.que, 'Cómo: ' + x.como, x.cuando ? 'Cuándo: ' + x.cuando : ''].filter(Boolean).join('\n')).join('\n');
  }
  const out = { general: a.modulos.length || a.frontend ? general(a, f, s) : '', conexiones: null, modulos: {}, checks: {} };
  if (a.modulos.length) { const cx = conexiones(a); out.conexiones = { svg: cx.svg, panel: cx.panel, leyenda: cx.leyenda }; out.checks.conexiones = cx.checks; }
  let fall = 0, cru = 0; a.modulos.forEach((m, i) => { const r = porModulo(a, m, i); out.modulos[m.id] = { svg: r.svg, panel: r.panel, leyenda: r.leyenda }; fall += r.checks.fallidas; cru += r.checks.cruces; });
  out.checks.modulos = { diagramas: a.modulos.length, fallidas: fall, cruces: cru };
  U.escribirJson(path.join(datos, 'diagramas.json'), out);
  const c = out.checks.conexiones || {};
  console.log('Diagramas: general · conexiones (' + (c.dibujadas || 0) + '/' + (c.conexiones || 0) + ' flechas, ' + (c.fallidas || 0) + ' sin ruta, ' + (c.cruces || 0) + ' cruces sobre cajas, ' + (c.rotulos || 0) + ' rótulos) · ' + a.modulos.length + ' por módulo (' + fall + ' sin ruta, ' + cru + ' cruces) · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  if ((c.fallidas || 0) + (c.cruces || 0) + fall + cru) U.aviso('Hay flechas sin ruta o que cruzan cajas: revisa ' + JSON.stringify(c.cruces_ejemplo || []));
  return out;
}
if (require.main === module) ejecutar(U.argumentos({ salida: { ayuda: 'carpeta de salida usada en extraer.js', def: 'Recursos/Documentacion/Producto' } }, AYUDA));
module.exports = { ejecutar };
