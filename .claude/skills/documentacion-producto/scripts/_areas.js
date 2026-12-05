'use strict';
const U = require('./_comun');

const OBJETIVO_MAX = 10;
const AVISO_MAX = 12;

function porModelo(caps, modelos) {
  const areas = new Map();
  for (const c of caps) {
    const m = modelos.find(x => x.id === c.modelo);
    const id = m ? m.id : c.id;
    if (!areas.has(id)) areas.set(id, { id, nombre: m ? m.nombre : c.nombre, descripcion: m ? m.objetivo : '', capacidades: [], propuesta: !m, motivo: m ? '' : 'sin MOD declarado' });
    areas.get(id).capacidades.push(c.id);
  }
  return [...areas.values()];
}

function calcular(s, ajustes) {
  const caps = s.capacidades || []; const modelos = s.modelos || [];
  const avisos = []; const AJ = (ajustes && ajustes.areas) || null;
  let areas;
  if (AJ && Object.keys(AJ).length) {
    const usadas = new Set(); areas = [];
    for (const [id, v] of Object.entries(AJ)) {
      const ids = (v.capacidades || []).filter(x => { if (!caps.some(c => c.id === x)) { avisos.push('ajustes.areas.' + id + ': el PAN «' + x + '» no existe en la especificación'); return false; } if (usadas.has(x)) { avisos.push('ajustes.areas: «' + x + '» está en dos áreas; queda en la primera'); return false; } usadas.add(x); return true; });
      if (ids.length) areas.push({ id, nombre: v.nombre || U.legible(id), descripcion: v.descripcion || '', capacidades: ids, propuesta: false });
    }
    for (const c of caps) if (!usadas.has(c.id)) { avisos.push('El PAN «' + c.id + '» no está en ninguna área de ajustes.areas: queda como área propia'); areas.push({ id: c.id, nombre: c.nombre, capacidades: [c.id], propuesta: true }); }
  } else areas = porModelo(caps, modelos);
  for (const a of areas) {
    const ids = new Set(a.capacidades.map(id => (caps.find(c => c.id === id) || {}).modelo).filter(Boolean));
    a.modelos = modelos.filter(m => ids.has(m.id)).map(m => m.id);
  }
  const vistos = new Set();
  for (const a of areas) { let sl = U.slug(a.id); while (vistos.has(sl)) sl += '-2'; vistos.add(sl); a.slug = sl; }
  if (areas.length > AVISO_MAX) avisos.push(areas.length + ' módulos de negocio: son demasiados para un informe. Agrupa los PAN por proceso de negocio en ajustes.json → areas (orientación: 4 a ' + OBJETIVO_MAX + ').');
  if (areas.some(a => a.propuesta)) avisos.push('Hay PAN sin MOD declarado: quedan como área propia. Asígnales su modelo en la especificación o agrúpalos en ajustes.json → areas.');
  return { areas, avisos };
}

function fusionar(area, s, nombreArea) {
  const mias = area.capacidades.map(id => s.capacidades.find(c => c.id === id)).filter(Boolean);
  const mods = (area.modelos || []).map(id => (s.modelos || []).find(m => m.id === id)).filter(Boolean);
  const unicos = l => { const v = new Set(); return l.filter(x => (v.has(x.id) ? false : (v.add(x.id), true))); };
  const act = new Map(); for (const c of mias) for (const a of c.actores || []) act.set(String(a).toLowerCase(), a);
  return {
    id: area.id, slug: area.slug, nombre: nombreArea || area.nombre, area: true, capacidades: mias, modelos: mods,
    descripcion: area.descripcion || mias.map(c => U.textoPlano(c.descripcion)).filter(Boolean).slice(0, 2).join(' '),
    proposito: area.descripcion || (mias[0] && mias[0].descripcion) || '',
    funcs: unicos(mias.flatMap(c => c.funcs)), rns: unicos(mods.flatMap(m => m.rns).concat(mias.flatMap(c => c.rns))),
    lims: unicos(mods.flatMap(m => m.lims).concat(mias.flatMap(c => c.lims))), inds: unicos(mods.flatMap(m => m.inds)),
    archivos: [...new Set(mods.map(m => m.archivo).concat(mias.flatMap(c => c.archivos)))], actores: [...act.values()].slice(0, 20),
  };
}

function compacto(r) { return { total: r.areas.length, orientacion: '4 a ' + OBJETIVO_MAX, areas: r.areas.map(a => ({ id: a.id, nombre: a.nombre, capacidades: a.capacidades, modelos: a.modelos, ...(a.propuesta ? { motivo: a.motivo || 'propuesta' } : {}) })), avisos: r.avisos }; }

module.exports = { calcular, fusionar, compacto, OBJETIVO_MAX };
