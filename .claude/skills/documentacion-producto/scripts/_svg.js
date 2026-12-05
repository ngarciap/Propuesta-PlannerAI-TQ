'use strict';

const COL = { navy: '#0046AD', cyan: '#009FDA', gray: '#6D6E71', lime: '#A8B400', orange: '#E98300', magenta: '#D10074', green: '#3F9C35',
  red: '#DC5034', wine: '#A90061', ink: '#0b0b0b', paper: '#fcfcfb', plane: '#f9f9f7', white: '#ffffff', grid: '#e1e0d9', muted: '#96958d' };
const TIPOS = {
  cod: { nombre: 'Código del API (importa de otro módulo)', corto: 'Código', color: COL.navy, dash: '' },
  http: { nombre: 'Llamada HTTP del frontend a otro módulo', corto: 'HTTP del frontend', color: COL.cyan, dash: '10 4' },
  tab: { nombre: 'Tabla de otro módulo (clave foránea)', corto: 'Tabla de otro módulo', color: COL.magenta, dash: '3 3' },
  ext: { nombre: 'Sistema externo', corto: 'Sistema externo', color: COL.orange, dash: '6 4' },
};
const X = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n2 = v => Math.round(v * 100) / 100;
const CW = 6.3, CWB = 6.9; // ancho medio por carácter (Titillium Web) a 12.5 px

function wrap(str, maxW, bold, fs = 12.5) {
  const cw = (bold ? CWB : CW) * fs / 12.5; const max = Math.max(4, Math.floor((maxW - 2) / cw));
  const words = String(str == null ? '' : str).split(/\s+/).filter(Boolean); const out = []; let cur = '';
  for (let w of words) {
    while (w.length > max) { let cut = -1; for (let i = Math.min(max, w.length - 1); i > 3; i--) if (/[/._-]/.test(w[i - 1]) || (/[a-z0-9]/.test(w[i - 1]) && /[A-Z]/.test(w[i]))) { cut = i; break; } if (cut < 0) cut = max; if (cur) { out.push(cur); cur = ''; } out.push(w.slice(0, cut)); w = w.slice(cut); }
    if (!cur) cur = w; else if ((cur + ' ' + w).length <= max) cur += ' ' + w; else { out.push(cur); cur = w; }
  }
  if (cur) out.push(cur); return out.length ? out : [''];
}
function trunc(str, w, fs = 12.5, bold) { str = String(str == null ? '' : str); if (!w) return str; const m = Math.floor((w - 2) / ((bold ? CWB : CW) * fs / 12.5)); return str.length <= m ? str : str.slice(0, Math.max(3, m - 1)).replace(/[\s·.,/_-]+[^\s·.,/_-]*$/, '') + '…'; }
function text(x, y, s, o = {}) {
  const fs = o.fs || 12.5, fw = o.fw || 400; s = trunc(s, o.w, fs, fw >= 600);
  return `<text x="${n2(x)}" y="${n2(y)}" font-size="${fs}" font-weight="${fw}" fill="${o.fill || COL.ink}" text-anchor="${o.anchor || 'middle'}"${o.cls ? ` class="${o.cls}"` : ''}>${X(s)}</text>`;
}
function rect(x, y, w, h, o = {}) {
  return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="${o.rx == null ? 6 : o.rx}" fill="${o.fill || COL.white}" stroke="${o.stroke || COL.navy}" stroke-width="${o.sw || 1.6}"${o.dash ? ` stroke-dasharray="${o.dash === true ? '7 5' : o.dash}"` : ''}/>`;
}
function card(x, y, w, title, lines, o = {}) {
  const inner = w - 16; const fs = o.fs || 12.5;
  const t = title ? wrap(title, inner, true, fs) : []; const body = []; for (const l of (lines || [])) for (const x2 of wrap(l, inner, false, fs - 0.5)) body.push(x2);
  const lh = fs * 1.25; const n = t.length + body.length; const h = o.h || Math.max(28, 12 + lh * n + 6);
  let s = rect(x, y, w, h, { fill: o.fill || COL.white, stroke: o.stroke || COL.navy, dash: o.dash, sw: o.sw, rx: o.rx });
  let yy = y + 8 + fs; const ax = o.left ? x + 8 : x + w / 2; const anchor = o.left ? 'start' : 'middle';
  t.forEach(l => { s += text(ax, yy, l, { fw: 700, fill: o.titleFill || o.textFill || COL.ink, w: inner, fs, anchor }); yy += lh; });
  body.forEach(l => { s += text(ax, yy, l, { fill: o.textFill || COL.gray, w: inner, fs: fs - 0.5, anchor }); yy += lh; });
  return { s, h };
}
function chip(x, y, w, label, o = {}) {
  const L = wrap(label, w - 12, false, 12).slice(0, 2); const h = L.length > 1 ? 12 + 15 * L.length : 28;
  let s = rect(x, y, w, h, { stroke: o.stroke || COL.cyan, fill: o.fill || COL.white, dash: o.dash, rx: o.rx });
  L.forEach((l, i) => { s += text(x + w / 2, y + (L.length > 1 ? 18 + 15 * i : 18.5), l, { fs: 12, fill: o.textFill || COL.ink, w: w - 12 }); });
  return { s, h };
}
function grid(x, y, w, items, cols, o = {}) {
  const gap = o.gap || 10; const rowGap = o.rowGap || 8; cols = Math.max(1, Math.min(cols, items.length || 1)); const cw = (w - gap * (cols - 1)) / cols; let s = ''; let yy = y;
  for (let i = 0; i < items.length; i += cols) {
    const row = items.slice(i, i + cols);
    const mk = (it, j, h) => (o.chip ? chip(x + j * (cw + gap), yy, cw, it.title, o) : card(x + j * (cw + gap), yy, cw, it.title, it.lines, Object.assign({}, o, it.o || {}, h ? { h } : {})));
    const rh = Math.max(...row.map((it, j) => mk(it, j).h));
    row.forEach((it, j) => { const b = mk(it, j, o.chip ? 0 : rh); s += it.attrs ? `<g ${it.attrs}>${b.s}</g>` : b.s; if (o.onCard) o.onCard(it, x + j * (cw + gap), yy, cw, rh); });
    yy += rh + rowGap;
  }
  return { s, h: items.length ? yy - y - rowGap : 0 };
}
function container(x, y, w, title, color, inner, o = {}) {
  const pad = o.pad || 14; const top = o.top || 40;
  const c = inner(x + pad, y + top, w - 2 * pad); const h = top + c.h + pad;
  return { s: rect(x, y, w, h, { rx: 10, fill: o.fill || COL.paper, stroke: color, sw: o.sw || 2.2, dash: o.dash }) + text(x + 16, y + 26, title, { fs: o.fs || 15, fw: 700, fill: COL.navy, anchor: 'start', w: w - 32 }) + c.s, h };
}
function flecha(d, color, o = {}) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${o.sw || 1.8}"${o.dash ? ` stroke-dasharray="${o.dash === true ? '6 4' : o.dash}"` : ''} marker-end="url(#${o.marker || 'fin'})"/>`;
}
function rotulo(x, y, s, o = {}) {
  s = trunc(s, o.w, 12, false);
  return `<text x="${n2(x)}" y="${n2(y)}" font-size="12" fill="${o.fill || COL.gray}" text-anchor="${o.anchor || 'middle'}" stroke="#ffffff" stroke-width="5" stroke-linejoin="round" paint-order="stroke">${X(s)}</text>`;
}
function marcadores(pref) {
  const mk = (id, color) => `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="${color}"/></marker>`;
  return mk(pref + 'fin', COL.gray) + Object.entries(TIPOS).map(([k, t]) => mk(pref + 'mk-' + k, t.color)).join('');
}
function svgWrap(w, h, aria, body, attrs, pref) {
  return `<svg${attrs ? ' ' + attrs : ''} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n2(w)} ${n2(h)}" width="${n2(w)}" height="${n2(h)}" role="img" aria-label="${X(aria)}" font-family="'Titillium Web', sans-serif"><defs>${marcadores(pref || '')}</defs>${body}</svg>`;
}
const grosor = n => n2(Math.min(5.2, 1.4 + Math.log2(1 + n) * 0.85));

const G = 10; const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
class Router {
  constructor(W, H) { this.nx = Math.ceil(W / G); this.ny = Math.ceil(H / G); const n = this.nx * this.ny; this.blocked = new Uint8Array(n); this.used = new Uint8Array(n); this.hug = new Uint8Array(n); this.boxes = new Map(); this.obstacles = []; this.listo = false; }
  cellsOf(r) { const x0 = Math.max(0, Math.floor(r.x / G)), x1 = Math.min(this.nx - 1, Math.ceil((r.x + r.w) / G) - 1), y0 = Math.max(0, Math.floor(r.y / G)), y1 = Math.min(this.ny - 1, Math.ceil((r.y + r.h) / G) - 1); const out = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) out.push(y * this.nx + x); return out; }
  addBox(id, r, kind) { const cells = this.cellsOf(r); for (const c of cells) if (this.blocked[c] < 255) this.blocked[c]++; this.boxes.set(id, { id, r, kind, cells }); this.obstacles.push({ id, kind, x: r.x, y: r.y, w: r.w, h: r.h }); }
  prepare() { if (this.listo) return; this.listo = true; for (const b of this.boxes.values()) if (b.kind === 'mod') for (const c of b.cells) { const cx = c % this.nx, cy = (c / this.nx) | 0; for (const [dx, dy] of DIRS) { const x = cx + dx, y = cy + dy; if (x >= 0 && y >= 0 && x < this.nx && y < this.ny) { const k = y * this.nx + x; if (!this.blocked[k]) this.hug[k] = 1; } } } }
  ring(id) { const b = this.boxes.get(id); const set = new Set(b.cells); const out = []; const seen = new Set();
    for (const c of b.cells) { const cx = c % this.nx, cy = (c / this.nx) | 0; DIRS.forEach(([dx, dy], d) => { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= this.nx || y >= this.ny) return; const k = y * this.nx + x; if (set.has(k) || this.blocked[k]) return; const key = k * 4 + d; if (seen.has(key)) return; seen.add(key); out.push({ cell: k, d }); }); }
    return out; }
  route(srcId, dstId, opt = {}) {
    this.prepare(); if (!this.boxes.has(srcId) || !this.boxes.has(dstId)) return null;
    const nx = this.nx, size = this.nx * this.ny * 4; const BEND = opt.bend || 9, USED = opt.used || 7, HUG = opt.hug == null ? 3 : opt.hug;
    const src = this.ring(srcId), dst = this.ring(dstId); if (!src.length || !dst.length) return null;
    const dstMap = new Map(); for (const r of dst) dstMap.set(r.cell, (dstMap.get(r.cell) || []).concat([r.d]));
    const dB = this.boxes.get(dstId).r; const tx = (dB.x + dB.w / 2) / G, ty = (dB.y + dB.h / 2) / G;
    const gs = new Float32Array(size).fill(Infinity); const parent = new Int32Array(size).fill(-1); const done = new Uint8Array(size); const heap = [];
    const push = (f, s) => { heap.push([f, s]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const h = c => Math.abs((c % nx) - tx) + Math.abs(((c / nx) | 0) - ty);
    for (const s of src) { const st = s.cell * 4 + s.d; const g0 = Math.min(this.used[s.cell], 3) * USED; if (g0 < gs[st]) { gs[st] = g0; push(g0 + h(s.cell), st); } }
    let goal = -1;
    while (heap.length) {
      const [, st] = pop(); if (done[st]) continue; done[st] = 1; const cell = (st / 4) | 0, d = st % 4;
      if (dstMap.has(cell)) { goal = st; break; }
      const cx = cell % nx, cy = (cell / nx) | 0;
      for (let nd = 0; nd < 4; nd++) {
        if (nd === (d + 2) % 4) continue; const x = cx + DIRS[nd][0], y = cy + DIRS[nd][1]; if (x < 0 || y < 0 || x >= nx || y >= this.ny) continue;
        const k = y * nx + x; if (this.blocked[k]) continue; const isGoal = dstMap.has(k);
        let g = gs[st] + 1 + (nd !== d ? BEND : 0) + Math.min(this.used[k], 3) * USED + (this.hug[k] && !isGoal ? HUG : 0);
        if (isGoal && !dstMap.get(k).map(dd => (dd + 2) % 4).includes(nd)) g += BEND;
        const ns = k * 4 + nd; if (g < gs[ns]) { gs[ns] = g; parent[ns] = st; push(g + h(k), ns); }
      }
    }
    if (goal < 0) return null;
    const cells = []; for (let s = goal; s >= 0; s = parent[s]) cells.push((s / 4) | 0); cells.reverse();
    for (const c of cells) if (this.used[c] < 250) this.used[c]++;
    return this.polyline(cells, srcId, dstId, src, dstMap);
  }
  polyline(cells, srcId, dstId, srcRing, dstMap) {
    const nx = this.nx; const ctr = c => [(c % nx) * G + G / 2, ((c / nx) | 0) * G + G / 2];
    const sBox = this.boxes.get(srcId).r, dBox = this.boxes.get(dstId).r; const first = cells[0], last = cells[cells.length - 1];
    const sd = srcRing.filter(r => r.cell === first).map(r => r.d); const ed = dstMap.get(last) || []; const pts = cells.map(ctr);
    const borde = (box, c, dir) => { const [cx, cy] = ctr(c); const [dx, dy] = DIRS[dir]; if (dx) return [dx < 0 ? box.x : box.x + box.w, Math.min(box.y + box.h - 3, Math.max(box.y + 3, cy)), cx, cy]; return [Math.min(box.x + box.w - 3, Math.max(box.x + 3, cx)), dy < 0 ? box.y : box.y + box.h, cx, cy]; };
    let so = sd[0]; if (sd.length > 1 && pts.length > 1) { const mv = [Math.sign(pts[1][0] - pts[0][0]), Math.sign(pts[1][1] - pts[0][1])]; const m = sd.find(d => DIRS[d][0] === mv[0] && DIRS[d][1] === mv[1]); if (m !== undefined) so = m; }
    let eo = ed[0]; if (ed.length > 1 && pts.length > 1) { const n = pts.length; const mv = [Math.sign(pts[n - 1][0] - pts[n - 2][0]), Math.sign(pts[n - 1][1] - pts[n - 2][1])]; const m = ed.find(d => DIRS[d][0] === -mv[0] && DIRS[d][1] === -mv[1]); if (m !== undefined) eo = m; }
    const sp = borde(sBox, first, so), ep = borde(dBox, last, eo);
    const out = [[sp[0], sp[1]]]; if (sp[1] !== sp[3] && DIRS[so][0]) out.push([sp[2], sp[1]]); if (sp[0] !== sp[2] && DIRS[so][1]) out.push([sp[0], sp[3]]);
    for (const p of pts) out.push(p);
    if (ep[1] !== ep[3] && DIRS[eo][0]) out.push([ep[2], ep[1]]); if (ep[0] !== ep[2] && DIRS[eo][1]) out.push([ep[0], ep[3]]);
    out.push([ep[0], ep[1]]); return simplificar(out);
  }
}
function simplificar(pts) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) { const a = out[out.length - 1], b = pts[i], c = pts[i + 1]; if ((a[0] === b[0] && b[0] === c[0]) || (a[1] === b[1] && b[1] === c[1]) || (a[0] === b[0] && a[1] === b[1])) continue; out.push(b); }
  out.push(pts[pts.length - 1]); return out;
}
function caminoRedondeado(pts, r = 7) {
  if (pts.length < 3) return 'M' + pts.map(p => n2(p[0]) + ' ' + n2(p[1])).join(' L');
  let d = 'M' + n2(pts[0][0]) + ' ' + n2(pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1], p1 = pts[i], p2 = pts[i + 1]; const l1 = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), l2 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]); const rr = Math.min(r, l1 / 2, l2 / 2);
    const a = [p1[0] - Math.sign(p1[0] - p0[0]) * rr, p1[1] - Math.sign(p1[1] - p0[1]) * rr], b = [p1[0] + Math.sign(p2[0] - p1[0]) * rr, p1[1] + Math.sign(p2[1] - p1[1]) * rr];
    d += ' L' + n2(a[0]) + ' ' + n2(a[1]) + ' Q' + n2(p1[0]) + ' ' + n2(p1[1]) + ' ' + n2(b[0]) + ' ' + n2(b[1]);
  }
  const e = pts[pts.length - 1]; return d + ' L' + n2(e[0]) + ' ' + n2(e[1]);
}
function segToca(a, b, r, enc = 1) { const x0 = r.x + enc, y0 = r.y + enc, x1 = r.x + r.w - enc, y1 = r.y + r.h - enc; if (x1 <= x0 || y1 <= y0) return false; return Math.max(a[0], b[0]) > x0 && Math.min(a[0], b[0]) < x1 && Math.max(a[1], b[1]) > y0 && Math.min(a[1], b[1]) < y1; }
function polyToca(pts, r, enc = 1) { for (let i = 0; i < pts.length - 1; i++) if (segToca(pts[i], pts[i + 1], r, enc)) return true; return false; }
const solapa = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function colocarRotulos(rutas, obstaculos, W, H, textoDe) {
  const puestos = []; let ocultos = 0;
  const cabe = bb => bb.x >= 4 && bb.y >= 4 && bb.x + bb.w <= W - 4 && bb.y + bb.h <= H - 4 && !obstaculos.some(o => solapa(bb, { x: o.x - 2, y: o.y - 2, w: o.w + 4, h: o.h + 4 })) && !puestos.some(p => solapa(bb, { x: p.x - 3, y: p.y - 3, w: p.w + 6, h: p.h + 6 }));
  for (const e of rutas.slice().sort((a, b) => b.c.n - a.c.n)) {
    const t = textoDe(e); if (!t) continue; const w = t.length * 6.4 + 12, h = 18; let pos = null;
    const segs = []; for (let i = 0; i < e.pts.length - 1; i++) { const a = e.pts[i], b = e.pts[i + 1]; segs.push({ a, b, len: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) }); }
    segs.sort((x, y) => y.len - x.len);
    for (const sg of segs) { if (sg.len < 16 || pos) continue; for (const t2 of [0.5, 0.35, 0.65, 0.2, 0.8]) { const px = sg.a[0] + (sg.b[0] - sg.a[0]) * t2, py = sg.a[1] + (sg.b[1] - sg.a[1]) * t2; const bb = { x: px - w / 2, y: py - h / 2, w, h }; if (cabe(bb)) { pos = { px, py, bb }; break; } } }
    if (pos) { puestos.push(pos.bb); e.rotulo = { t, x: pos.px, y: pos.py, bb: pos.bb }; } else ocultos++;
  }
  return { puestos: puestos.length, ocultos };
}
function verificarRutas(rutas, obstaculos, puestos) {
  let cruces = 0; const lista = [];
  for (const e of rutas) for (const o of obstaculos) { if (o.id === e.s || o.id === e.d || o.kind === 'area') continue; if (polyToca(e.pts, o, 1)) { cruces++; if (lista.length < 8) lista.push(e.c.de + '>' + e.c.a + ' × ' + o.id); } }
  return { cruces, lista };
}

module.exports = { COL, TIPOS, X, n2, wrap, trunc, text, rect, card, chip, grid, container, flecha, rotulo, marcadores, svgWrap, grosor, Router, caminoRedondeado, polyToca, solapa, colocarRotulos, verificarRutas, G };
