'use strict';
// Orden: ajustes.iconos.<id>, palabras clave (assets/iconos-reglas.json), hash del nombre sobre el pool libre, monograma.
// Ningún ícono se repite entre módulos hermanos y ninguno queda con el genérico.
const path = require('path');
const U = require('./_comun');

const norm = s => U.sinTildes(String(s || '')).toLowerCase();
const hash = s => { let h = 5381; for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0; return h; };
const palabras = s => norm(s).split(/[^a-z0-9]+/).filter(Boolean);

function pool(I) { const est = new Set(I._estructurales || []); return Object.keys(I).filter(k => !k.startsWith('_') && !est.has(k) && typeof I[k] === 'string'); }

function coincide(nombre, stem) {
  if (stem.includes(' ')) return norm(nombre).includes(stem);
  return palabras(nombre).some(w => w.startsWith(stem));
}

function candidatos(nombre, reglas, P) {
  const out = [];
  for (const r of reglas) if (r.palabras.some(s => coincide(nombre, s))) for (const ic of r.iconos) if (P.has(ic) && !out.includes(ic)) out.push(ic);
  return out;
}

function monograma(nombre, usados) {
  const ws = palabras(nombre).filter(w => w.length > 2); let base = ((ws[0] || 'm')[0] + ((ws[1] || ws[0] || 'm')[ws[1] ? 0 : 1] || '')).toUpperCase(); let k = base, n = 2;
  while (usados.has('mono-' + k)) k = base + n++;
  return 'mono-' + k;
}
const svgMonograma = clave => "<rect x='3' y='3' width='18' height='18' rx='4'/><text x='12' y='15.5' text-anchor='middle' font-size='8.5' font-weight='700' fill='currentColor' stroke='none' font-family='sans-serif'>" + clave.slice(5, 8).replace(/[<>&]/g, '') + '</text>';

function asignar(items, ajustes) {
  const I = U.leerJson(path.join(U.ASSETS, 'iconos.json'), {}); const reglas = (U.leerJson(path.join(U.ASSETS, 'iconos-reglas.json'), { reglas: [] }).reglas) || [];
  const P = new Set(pool(I)); const poolOrden = [...P]; const fijados = (ajustes && ajustes.iconos) || {};
  const usados = new Set(); const asignados = {}; const extra = {}; const avisos = [];
  for (const it of items) if (fijados[it.id]) {
    if (!I[fijados[it.id]] || String(fijados[it.id]).startsWith('_')) { avisos.push('ajustes.iconos.' + it.id + ': «' + fijados[it.id] + '» no existe en assets/iconos.json; se ignora.'); continue; }
    if (usados.has(fijados[it.id])) { avisos.push('ajustes.iconos.' + it.id + ': «' + fijados[it.id] + '» ya lo usa otro módulo; se ignora.'); continue; }
    asignados[it.id] = { icono: fijados[it.id], origen: 'ajuste' }; usados.add(fijados[it.id]);
  }
  const cand = {}; for (const it of items) cand[it.id] = candidatos(it.nombre + ' ' + it.id.replace(/-/g, ' '), reglas, P);
  const maxR = Math.max(0, ...Object.values(cand).map(c => c.length));
  for (let r = 0; r < maxR; r++) for (const it of items) { if (asignados[it.id]) continue; const ic = cand[it.id][r]; if (ic && !usados.has(ic)) { asignados[it.id] = { icono: ic, origen: 'regla' }; usados.add(ic); } }
  for (const it of items) {
    if (asignados[it.id]) continue;
    let ic = null; if (poolOrden.length) { const ini = hash(norm(it.nombre + it.id)) % poolOrden.length; for (let k = 0; k < poolOrden.length; k++) { const c = poolOrden[(ini + k) % poolOrden.length]; if (!usados.has(c)) { ic = c; break; } } }
    if (ic) { asignados[it.id] = { icono: ic, origen: 'hash' }; usados.add(ic); continue; }
    const m = monograma(it.nombre, usados); extra[m] = svgMonograma(m); asignados[it.id] = { icono: m, origen: 'monograma' }; usados.add(m);
  }
  return { asignados, extra, avisos };
}
module.exports = { asignar };
