'use strict';
const path = require('path');
const U = require('./_comun');

const RX_SALE = /\b(env[ií]a|exporta|publica|notifica|hacia)\b/i;
const unico = a => [...new Set(a.filter(Boolean))];
const limpio = s => String(s || '').replace(/\.\s*$/, '').trim();

function desdeEspecificacion(i, a, specs) {
  const c = i.campos || {};
  const pans = String(c['Entra por'] || '').match(/PAN-\d+/g) || [];
  const modulos = unico(pans.flatMap(p => a.modulos.filter(m => m.capacidades.some(k => k.id === p)).map(m => m.nombre)));
  const como = [i.tipo ? 'Integración ' + i.tipo : '', pans.length ? 'entra por ' + pans.map(p => { const cap = specs.capacidades.find(x => x.id === p); return p + (cap ? ' «' + cap.nombre + '»' : ''); }).join(', ') : '',
    c['Quién prepara el insumo'] ? 'insumo: ' + limpio(c['Quién prepara el insumo']) : '', c['Pasos a mano'] ? 'pasos a mano: ' + limpio(c['Pasos a mano']) : ''].filter(Boolean).join(' · ');
  return { id: 'x:' + U.slug(i.id), nombre: i.nombre, rol: i.tipo, tipo: i.tipo || 'integracion', int: i.id,
    flujos: [{ sentido: RX_SALE.test(c['Qué hace'] || '') ? 'sale' : 'entra', modulo: modulos[0] || '', que: limpio(c['Qué hace']), como, cuando: limpio(c['Cuándo']), siFalla: limpio(c['Si falla']), origen: 'especificación' }],
    evidencia: { archivos: [specs.fuente], endpoints: [], callbacks: [] } };
}

function desdeCodigo(e, a, repo) {
  const flujos = []; const archivos = [];
  for (const c of a.conexiones.filter(x => x.tipo === 'ext' && x.a === e.id)) {
    const m = a.modulos.find(x => x.id === c.de); if (!m) continue;
    const src = m.carpetas.flatMap(d => U.recorrer(path.join(repo, d), n => /\.py$/.test(n))).map(p => { archivos.push(U.rel(repo, p)); return U.leer(p); }).filter(t => /\b(httpx|requests|aiohttp)\b/.test(t)).join('\n');
    const metodos = unico([...src.matchAll(/\.\s*(get|post|put|patch|delete)\s*\(/gi)].map(x => x[1].toUpperCase()));
    const lib = unico([...src.matchAll(/^\s*(?:import|from)\s+(httpx|requests|aiohttp)\b/gm)].map(x => x[1]));
    flujos.push({ sentido: 'sale', modulo: m.nombre, que: 'Datos del módulo «' + m.nombre + '»', como: ['HTTP' + (metodos.length ? ' ' + metodos.join('/') : ''), lib.join(', '), /timeout/i.test(src) ? 'con tiempo límite' : ''].filter(Boolean).join(' · '),
      cuando: /retry|reintent/i.test(src) ? 'con reintentos' : '', origen: 'auto' });
  }
  return { id: e.id, nombre: e.nombre, rol: '', tipo: e.tipo, flujos: flujos.length ? flujos : [{ sentido: 'sale', que: 'Intercambio de datos', como: 'HTTP', cuando: '', origen: 'auto' }], evidencia: { archivos: unico(archivos).slice(0, 6), endpoints: [], callbacks: [] } };
}

function calcular(repo, f, a, specs) {
  const deSpec = (specs.integraciones || []).map(i => desdeEspecificacion(i, a, specs));
  const ids = new Set(deSpec.map(x => x.id));
  return deSpec.concat((a.externos || []).filter(e => !ids.has(e.id)).map(e => desdeCodigo(e, a, repo)));
}

function fusionar(auto, texto = {}) {
  return (auto || []).map(e => {
    const x = texto[e.id] || texto[e.nombre] || {}; const ag = Array.isArray(x.flujos) ? x.flujos : [];
    const flujos = e.flujos.map(fl => { const o = ag.find(g => g.sentido === fl.sentido && (!g.modulo || g.modulo === fl.modulo) && !g._usado); if (!o) return fl; o._usado = true; return Object.assign({}, fl, ['que', 'como', 'cuando'].reduce((r, k) => (o[k] ? Object.assign(r, { [k]: o[k] }) : r), {}), { origen: 'agente' }); });
    for (const g of ag) if (!g._usado && g.sentido && g.que && g.como) flujos.push({ sentido: g.sentido, modulo: g.modulo || '', que: g.que, como: g.como, cuando: g.cuando || '', origen: 'agente' });
    for (const g of ag) delete g._usado;
    return Object.assign({}, e, { nombre: x.nombre || e.nombre, rol: x.rol || e.rol, flujos });
  });
}

const compacto = lista => (lista || []).map(e => ({ id: e.id, int: e.int || '', nombre: e.nombre, rol: e.rol, flujos: e.flujos.map(f => ({ sentido: f.sentido, modulo: f.modulo, que: U.recortar(f.que, 90), como: U.recortar(f.como, 120), cuando: f.cuando, siFalla: U.recortar(f.siFalla || '', 120) })) }));

module.exports = { calcular, fusionar, compacto };
