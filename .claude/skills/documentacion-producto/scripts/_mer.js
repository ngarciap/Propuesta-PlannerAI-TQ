'use strict';
/*
 * MER en SVG inline, sin red, desde los bloques ```mermaid erDiagram de PRODUCT.md. Solo dibuja las
 * claves; las columnas van en las tablas de la sección. Subconjunto de Mermaid que entiende:
 *   Entidad {  tipo nombre PK|FK|UK "comentario"  }     (claves y comentario opcionales)
 *   A ||--o{ B : "etiqueta"     cardinalidades |o || }o }|  /  o| || o{ |{ ; '--' o '..'
 */

const C = { azul: '#0046AD', cian: '#009FDA', gris: '#6D6E71', borde: '#D9DADB', blanco: '#FFFFFF', claro: '#F5F5F6' };

function bloquesMermaid(md) {
  return [...md.matchAll(/```mermaid\s*\n([\s\S]*?)```/g)]
    .map((m) => m[1])
    .filter((b) => /^\s*erDiagram\b/m.test(b));
}

const CARD = {
  '|o': { min: 0, max: 1 }, '||': { min: 1, max: 1 }, '}o': { min: 0, max: 'N' }, '}|': { min: 1, max: 'N' },
  'o|': { min: 0, max: 1 }, 'o{': { min: 0, max: 'N' }, '|{': { min: 1, max: 'N' },
};

function parsear(bloque, n) {
  const entidades = new Map();
  const relaciones = [];
  const entidad = (nombre) => {
    if (!entidades.has(nombre)) entidades.set(nombre, { nombre, atributos: [] });
    return entidades.get(nombre);
  };
  let actual = null;
  for (const [i, crudo] of bloque.split('\n').entries()) {
    const l = crudo.replace(/%%.*$/, '').trim();
    if (!l || l === 'erDiagram') continue;
    let m;
    if (actual) {
      if (l === '}') { actual = null; continue; }
      m = l.match(/^(\S+)\s+(\S+)(?:\s+((?:PK|FK|UK)(?:\s*,\s*(?:PK|FK|UK))*))?(?:\s+"([^"]*)")?$/);
      if (!m) throw new Error(`Diagrama ${n}, linea ${i + 1}: atributo no reconocido: "${l}"`);
      actual.atributos.push({ tipo: m[1], nombre: m[2], claves: m[3] ? m[3].split(/\s*,\s*/) : [] });
      continue;
    }
    if ((m = l.match(/^([\w-]+)\s*\{$/))) { actual = entidad(m[1]); continue; }
    m = l.match(/^([\w-]+)\s+(\|o|\|\||\}o|\}\|)(--|\.\.)(o\||\|\||o\{|\|\{)\s+([\w-]+)\s*:\s*(?:"([^"]*)"|(\S+))$/);
    if (m) {
      entidad(m[1]); entidad(m[5]);
      relaciones.push({ a: m[1], ca: CARD[m[2]], b: m[5], cb: CARD[m[4]], discontinua: m[3] === '..', etiqueta: m[6] ?? m[7] });
      continue;
    }
    throw new Error(`Diagrama ${n}, linea ${i + 1}: no reconocida: "${l}"`);
  }
  if (actual) throw new Error(`Diagrama ${n}: la entidad ${actual.nombre} no cierra con "}"`);
  if (!entidades.size) throw new Error(`Diagrama ${n}: no tiene entidades`);
  return { entidades: [...entidades.values()], relaciones };
}

const ANCHO_CAR = 7.4; // Verdana/Neo Sans a 12 px, con holgura
const anchoTexto = (t, k = ANCHO_CAR) => t.length * k;

function medir(e) {
  const claves = e.atributos.filter((a) => a.claves.length);
  const ocultos = e.atributos.length - claves.length;
  const filas = claves.map((a) => ({ a, texto: a.nombre }));
  if (ocultos) filas.push({ resto: `+ ${ocultos} atributo${ocultos === 1 ? '' : 's'}` });
  if (!filas.length) filas.push({ resto: 'sin claves declaradas' });
  const anchoFila = (f) => (f.resto ? anchoTexto(f.resto) + 24 : 34 + anchoTexto(f.a.nombre) + 14 + anchoTexto(f.a.tipo, 6.4) + 12);
  e.filas = filas;
  e.w = Math.ceil(Math.max(170, anchoTexto(e.nombre, 8) + 28, ...filas.map(anchoFila)));
  e.h = 32 + filas.length * 20 + 10;
}

function ordenar(entidades, relaciones) {
  const vecinos = new Map(entidades.map((e) => [e.nombre, new Set()]));
  for (const r of relaciones) { vecinos.get(r.a).add(r.b); vecinos.get(r.b).add(r.a); }
  const grado = (n) => vecinos.get(n).size;
  const pendientes = new Set(entidades.map((e) => e.nombre));
  const orden = [];
  while (pendientes.size) {
    const raiz = [...pendientes].sort((x, y) => grado(y) - grado(x))[0];
    const cola = [raiz];
    pendientes.delete(raiz);
    while (cola.length) {
      const n = cola.shift();
      orden.push(n);
      for (const v of [...vecinos.get(n)].sort((x, y) => grado(y) - grado(x))) {
        if (pendientes.has(v)) { pendientes.delete(v); cola.push(v); }
      }
    }
  }
  const porNombre = new Map(entidades.map((e) => [e.nombre, e]));
  return orden.map((n) => porNombre.get(n));
}

function disponer(entidades) {
  const n = entidades.length;
  const cols = n <= 3 ? n : Math.min(4, Math.ceil(Math.sqrt(n)));
  const filas = Math.ceil(n / cols);
  // Serpentina: las entidades consecutivas del recorrido quedan vecinas.
  entidades.forEach((e, i) => {
    e.fila = Math.floor(i / cols);
    const k = i % cols;
    e.col = e.fila % 2 === 0 ? k : cols - 1 - k;
  });
  const HGAP = 120, VGAP = 90, MARGEN = 24;
  const anchoCol = Array.from({ length: cols }, (_, c) => Math.max(0, ...entidades.filter((e) => e.col === c).map((e) => e.w)));
  const altoFila = Array.from({ length: filas }, (_, f) => Math.max(0, ...entidades.filter((e) => e.fila === f).map((e) => e.h)));
  const x0 = anchoCol.map((_, c) => MARGEN + anchoCol.slice(0, c).reduce((s, w) => s + w + HGAP, 0));
  const y0 = altoFila.map((_, f) => MARGEN + altoFila.slice(0, f).reduce((s, h) => s + h + VGAP, 0));
  for (const e of entidades) {
    e.x = x0[e.col] + (anchoCol[e.col] - e.w) / 2;
    e.y = y0[e.fila] + (altoFila[e.fila] - e.h) / 2;
  }
  return {
    W: Math.ceil(x0[cols - 1] + anchoCol[cols - 1] + MARGEN),
    H: Math.ceil(y0[filas - 1] + altoFila[filas - 1] + MARGEN),
  };
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (v) => Math.round(v * 10) / 10;

function borde(e, haciaX, haciaY) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  const dx = haciaX - cx, dy = haciaY - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const t = Math.min(dx ? (e.w / 2) / Math.abs(dx) : Infinity, dy ? (e.h / 2) / Math.abs(dy) : Infinity);
  return { x: cx + dx * t, y: cy + dy * t };
}

// u apunta hacia la otra entidad.
function marcas(p, u, card) {
  const v = { x: -u.y, y: u.x };
  const en = (d, s = 0) => ({ x: p.x + u.x * d + v.x * s, y: p.y + u.y * d + v.y * s });
  const linea = (a, b) => `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}"/>`;
  const out = [];
  if (card.max === 'N') { const t = en(13); out.push(linea(t, en(0, -7)), linea(t, en(0, 0)), linea(t, en(0, 7))); }
  else out.push(linea(en(7, -7), en(7, 7)));
  if (card.min === 0) { const c = en(20); out.push(`<circle cx="${r1(c.x)}" cy="${r1(c.y)}" r="4.5" fill="${C.blanco}"/>`); }
  else out.push(linea(en(18, -7), en(18, 7)));
  return out.join('');
}

// Recorte de Liang-Barsky contra r inflado m px.
function cruza(p, q, r, m = 6) {
  const x0 = r.x - m, y0 = r.y - m, x1 = r.x + r.w + m, y1 = r.y + r.h + m;
  const dx = q.x - p.x, dy = q.y - p.y;
  let t0 = 0, t1 = 1;
  for (const [pp, qq] of [[-dx, p.x - x0], [dx, x1 - p.x], [-dy, p.y - y0], [dy, y1 - p.y]]) {
    if (pp === 0) { if (qq < 0) return false; continue; }
    const t = qq / pp;
    if (pp < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}

const largo = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);

// Una linea que pasa por detras de una caja haria leer una relacion que no existe: gana la ruta mas
// corta (recta, codo o rodeo) que no cruce ninguna.
function rutear(A, B, otras, k) {
  const ca = { x: A.x + A.w / 2, y: A.y + A.h / 2 }, cb = { x: B.x + B.w / 2, y: B.y + B.h / 2 };
  const d = ((k % 3) - 1) * 14;          // separa puertos de relaciones que salen del mismo lado
  const G = 28 + (k % 4) * 12;           // separa rodeos que comparten pasillo
  const c = [[borde(A, cb.x, cb.y), borde(B, ca.x, ca.y)]];
  if (B.x > A.x + A.w || A.x > B.x + B.w) {
    const izq = A.x < B.x;
    const pa = { x: izq ? A.x + A.w : A.x, y: ca.y + d }, pb = { x: izq ? B.x : B.x + B.w, y: cb.y + d };
    const mx = (pa.x + pb.x) / 2;
    c.push([pa, { x: mx, y: pa.y }, { x: mx, y: pb.y }, pb]);
  }
  if (B.y > A.y + A.h || A.y > B.y + B.h) {
    const arriba = A.y < B.y;
    const pa = { x: ca.x + d, y: arriba ? A.y + A.h : A.y }, pb = { x: cb.x + d, y: arriba ? B.y : B.y + B.h };
    const my = (pa.y + pb.y) / 2;
    c.push([pa, { x: pa.x, y: my }, { x: pb.x, y: my }, pb]);
  }
  const yT = Math.min(A.y, B.y) - G, yB = Math.max(A.y + A.h, B.y + B.h) + G;
  const xL = Math.min(A.x, B.x) - G, xR = Math.max(A.x + A.w, B.x + B.w) + G;
  c.push([{ x: ca.x + d, y: A.y }, { x: ca.x + d, y: yT }, { x: cb.x + d, y: yT }, { x: cb.x + d, y: B.y }]);
  c.push([{ x: ca.x + d, y: A.y + A.h }, { x: ca.x + d, y: yB }, { x: cb.x + d, y: yB }, { x: cb.x + d, y: B.y + B.h }]);
  c.push([{ x: A.x, y: ca.y + d }, { x: xL, y: ca.y + d }, { x: xL, y: cb.y + d }, { x: B.x, y: cb.y + d }]);
  c.push([{ x: A.x + A.w, y: ca.y + d }, { x: xR, y: ca.y + d }, { x: xR, y: cb.y + d }, { x: B.x + B.w, y: cb.y + d }]);
  const cruces = (pts) => pts.slice(1).reduce((s, q, i) => s + otras.filter((o) => cruza(pts[i], q, o)).length, 0);
  return c.map((pts) => ({ pts, costo: cruces(pts) * 1e6 + largo(pts) })).sort((a, b) => a.costo - b.costo)[0].pts;
}

const unidad = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; };

function svg({ entidades, relaciones }, n) {
  entidades.forEach(medir);
  const orden = ordenar(entidades, relaciones);
  disponer(orden);
  const porNombre = new Map(orden.map((e) => [e.nombre, e]));
  const id = `mer-${n}`;
  const partes = [];
  const puntos = orden.flatMap((e) => [{ x: e.x, y: e.y }, { x: e.x + e.w, y: e.y + e.h }]);

  // Relaciones primero: quedan debajo de las cajas.
  relaciones.forEach((r, k) => {
    const A = porNombre.get(r.a), B = porNombre.get(r.b);
    if (A === B) return; // autorelacion: se lee en la tabla de relaciones
    const pts = rutear(A, B, orden.filter((e) => e !== A && e !== B), k);
    const pa = pts[0], pb = pts[pts.length - 1];
    partes.push(`<g stroke="${C.gris}" stroke-width="1.4" fill="none">`
      + `<polyline points="${pts.map((p) => `${r1(p.x)},${r1(p.y)}`).join(' ')}"${r.discontinua ? ' stroke-dasharray="6 4"' : ''}/>`
      + marcas(pa, unidad(pa, pts[1]), r.ca) + marcas(pb, unidad(pb, pts[pts.length - 2]), r.cb) + '</g>');
    puntos.push(...pts);
    if (r.etiqueta) {
      let i = 0;
      for (let j = 1; j < pts.length - 1; j++) if (largo([pts[j], pts[j + 1]]) > largo([pts[i], pts[i + 1]])) i = j;
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2, w = anchoTexto(r.etiqueta, 6.6) + 12;
      partes.push(`<rect x="${r1(mx - w / 2)}" y="${r1(my - 10)}" width="${r1(w)}" height="20" rx="4" fill="${C.blanco}" stroke="${C.borde}"/>`
        + `<text x="${r1(mx)}" y="${r1(my + 4)}" text-anchor="middle" font-size="11" fill="${C.gris}" font-style="italic">${esc(r.etiqueta)}</text>`);
      puntos.push({ x: mx - w / 2, y: my - 10 }, { x: mx + w / 2, y: my + 10 });
    }
  });

  // El lienzo se ajusta a lo dibujado: los rodeos pueden salir del area de las cajas.
  const M = 16;
  const minX = Math.floor(Math.min(...puntos.map((p) => p.x)) - M), minY = Math.floor(Math.min(...puntos.map((p) => p.y)) - M);
  const W = Math.ceil(Math.max(...puntos.map((p) => p.x)) + M - minX), H = Math.ceil(Math.max(...puntos.map((p) => p.y)) + M - minY);

  for (const e of orden) {
    const g = [`<g transform="translate(${r1(e.x)},${r1(e.y)})">`,
      `<rect width="${e.w}" height="${e.h}" rx="8" fill="${C.blanco}" stroke="${C.borde}"/>`,
      `<path d="M0 8a8 8 0 0 1 8-8h${e.w - 16}a8 8 0 0 1 8 8v24H0z" fill="${C.azul}"/>`,
      `<text x="14" y="21" font-size="13" font-weight="500" fill="${C.blanco}">${esc(e.nombre)}</text>`];
    e.filas.forEach((f, i) => {
      const y = 32 + 6 + i * 20 + 14;
      if (f.resto) { g.push(`<text x="14" y="${y}" font-size="11" fill="${C.gris}" font-style="italic">${esc(f.resto)}</text>`); return; }
      const clave = f.a.claves.join(',');
      g.push(`<text x="14" y="${y}" font-size="10" font-weight="500" fill="${f.a.claves.includes('PK') ? C.azul : C.gris}">${esc(clave)}</text>`,
        `<text x="${f.a.claves.length > 1 ? 48 : 36}" y="${y}" font-size="12" fill="${C.azul}">${esc(f.a.nombre)}</text>`,
        `<text x="${e.w - 12}" y="${y}" font-size="10.5" fill="${C.gris}" text-anchor="end">${esc(f.a.tipo)}</text>`);
    });
    g.push('</g>');
    partes.push(g.join(''));
  }

  const resumen = `${orden.length} entidades y ${relaciones.length} relaciones. El detalle de columnas y cardinalidades está en las tablas de esta sección.`;
  return `<svg class="mer-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="${id}-t ${id}-d" style="font-family:inherit">`
    + `<title id="${id}-t">Modelo entidad-relación: ${esc(orden.map((e) => e.nombre).join(', '))}</title>`
    + `<desc id="${id}-d">${esc(resumen)}</desc>`
    + partes.join('') + '</svg>';
}

// Lanza Error si la sintaxis no se entiende; n hace únicos los ids del SVG.
function dibujar(bloque, n) { const modelo = parsear(bloque, n); return { svg: svg(modelo, n), entidades: modelo.entidades.length, relaciones: modelo.relaciones.length }; }

module.exports = { bloquesMermaid, parsear, dibujar };
