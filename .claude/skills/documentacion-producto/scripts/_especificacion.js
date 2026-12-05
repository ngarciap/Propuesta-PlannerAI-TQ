'use strict';
const path = require('path');
const U = require('./_comun');

const NO_SON_SECCIONES = new Set(['Historial', 'Lo que no hace', 'Indicadores', 'Glosario']);
const ESTADO_RN = { '🟩': 'Confirmada', '🟨': 'Por validar', '❓': 'Abierta' };
const sinCodigo = s => String(s || '').replace(/`/g, '').trim();
const activos = l => (l || []).filter(x => !x.retirado);
const vinetas = txt => String(txt || '').split('\n').map(l => l.trim()).filter(l => /^[-*]\s+/.test(l)).map(l => l.replace(/^[-*]\s+/, ''));

function regla(rn) {
  const texto = String(rn.texto || '').replace(/^(🟩|🟨|❓)\s*/u, '').replace(/^\[técnica\]\s*/, '');
  return { id: rn.id, nombre: [ESTADO_RN[rn.estado] || '', rn.tecnica ? '[técnica]' : ''].filter(Boolean).join(' '), texto, estado: rn.estado || '', tecnica: !!rn.tecnica };
}

function limites(doc) {
  const out = [];
  const fuera = (doc.campos || {})['Fuera de alcance'];
  if (fuera) out.push({ id: doc.id + '-FA', nombre: 'Fuera de alcance', texto: fuera });
  const no = (doc.secciones || []).find(s => s.titulo === 'Lo que no hace');
  vinetas(no ? no.texto.join('\n') : '').forEach((t, i) => out.push({ id: doc.id + '-NH' + (i + 1), nombre: 'Lo que no hace', texto: t }));
  return out;
}

function indicador(ind) {
  const campos = Object.entries(ind.campos || {}).filter(([k]) => k !== 'ADO');
  const cvs = activos(ind.cv).map(cv => '**' + cv.id + '** ' + cv.texto);
  return { id: ind.id, nombre: ind.nombre, ado: (ind.campos || {}).ADO || '', campos: Object.fromEntries(campos), cv: activos(ind.cv),
    texto: campos.map(([k, v]) => '**' + k + ':** ' + String(v).replace(/\n+/g, ' ')).concat(cvs).join(' · ') };
}

function capacidad(pan) {
  const roles = (pan.roles || []).map(String);
  const secciones = (pan.secciones || []).filter(s => !NO_SON_SECCIONES.has(s.titulo));
  const funcs = secciones.map((s, i) => {
    const c = s.campos || {};
    return {
      id: pan.id + '-S' + (i + 1), nombre: s.titulo, descripcion: [c['Qué ve'], c['Qué puede hacer']].filter(Boolean).join(' '),
      actor: roles.join(', '), ruta: pan.ruta || '', pagina: sinCodigo(c.Captura), estado: pan.estado || '',
      siFalla: vinetas(c['Si falla']), criterios: activos(s.ca).map(ca => ({ id: ca.id, texto: ca.texto })),
      rn: activos(s.rn).map(r => r.id), ado: c.ADO || '', indicadores: c.Indicadores || '', filtros: c.Filtros || '',
    };
  });
  return {
    id: pan.id, slug: U.slug(pan.id), archivos: [pan.archivo], nombre: pan.nombre, tipo: pan.tipo || '', ruta: pan.ruta || '',
    modelo: pan.modelo || '', codigo: [].concat(pan.codigo || []).map(String), ado: String(pan.ado || ''),
    descripcion: (pan.campos || {}).Objetivo || '', estado: pan.estado || '',
    funcs, rns: secciones.flatMap(s => activos(s.rn)).map(regla), lims: limites(pan), actores: roles,
  };
}

function modelo(mod) {
  return { id: mod.id, nombre: mod.nombre, estado: mod.estado || '', ado: String(mod.ado || ''), archivo: mod.archivo, objetivo: (mod.campos || {}).Objetivo || '',
    campos: mod.campos || {}, inds: activos(mod.indicadores).map(indicador), rns: activos(mod.rn).map(regla), lims: limites(mod) };
}

function integracion(i) {
  const c = i.campos || {};
  return { id: i.id, nombre: i.nombre, tipo: /manual/i.test(c.Tipo || '') ? 'manual' : /autom/i.test(c.Tipo || '') ? 'automática' : '', campos: c };
}

function extraerEspecificacion(repo, ruta) {
  const archivo = path.resolve(repo, ruta || path.join('especificaciones', 'especificaciones.json'));
  const e = U.leerJson(archivo, null);
  if (!e) U.salir('No existe ' + archivo + '. Genera la especificación con el validador (desde la raíz, con el .venv del API activado: python scripts/validar_especificaciones.py) y vuelve a ejecutar.');
  const vigente = d => !['borrador', 'retirado'].includes(String(d.estado || ''));
  return {
    fuente: U.rel(repo, archivo).startsWith('..') ? archivo : U.rel(repo, archivo), generado: e.generado || '', configuracion: e.configuracion || {}, glosario: e.glosario || {},
    capacidades: (e.pantallas || []).filter(vigente).map(capacidad).sort((a, b) => a.id.localeCompare(b.id)),
    modelos: (e.modelos || []).filter(vigente).map(modelo),
    reglas_generales: activos(e.reglas_generales).map(regla),
    integraciones: activos(e.integraciones).map(integracion),
  };
}

module.exports = { extraerEspecificacion };
