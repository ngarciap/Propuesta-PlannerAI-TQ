#!/usr/bin/env node
'use strict';
const path = require('path');
const U = require('./_comun');

const AYUDA = `
consultar_spec.js — Imprime, de forma compacta, solo lo que hace falta para redactar un diagrama, un caso de Soporte o un requerimiento:
  --func PAN-01-S1,PAN-02-S1   qué ve y qué puede hacer, roles, «Si falla», criterios y reglas citadas de esas secciones
  --rn RN-04,RN-10             enunciado de esas reglas (de los PAN, los MOD y reglas-generales.md)
  --ind IND-01                 definición, fórmula, umbrales, cómo leerlo y CV de esos indicadores
  --cap PAN-01                 roles, objetivo y secciones de un PAN
Lee <salida>/datos/specs.json (no abre la especificación). Salida corta a propósito: no cargues el archivo completo.

Uso:  node scripts/consultar_spec.js --salida <carpeta> [--func …] [--rn …] [--ind …] [--cap PAN-NN] [--max 220]
`;
const o = U.argumentos({
  salida: { ayuda: 'carpeta de salida del reporte', def: 'Recursos/Documentacion/Producto' }, func: { ayuda: 'IDs de secciones separados por coma', def: '' },
  rn: { ayuda: 'IDs de reglas de negocio', def: '' }, ind: { ayuda: 'IDs de indicadores', def: '' }, cap: { ayuda: 'ID de un PAN', def: '' }, max: { ayuda: 'máximo de caracteres por texto', def: '220' },
}, AYUDA);
const s = U.leerJson(path.join(path.resolve(o.salida), 'datos', 'specs.json'), null); if (!s) U.salir('No existe datos/specs.json. Corre antes generar_reporte.js.');
const M = parseInt(o.max, 10) || 220; const t = x => U.recortar(U.textoPlano(x || ''), M);
const quiere = lista => new Set(String(lista || '').split(',').map(x => x.trim().toUpperCase()).filter(Boolean));
const F = quiere(o.func), R = quiere(o.rn), I = quiere(o.ind);
for (const c of s.capacidades) {
  if (o.cap && c.id === o.cap.toUpperCase()) { console.log('## ' + c.id + ' · ' + c.nombre + ' (' + c.tipo + ', ' + c.estado + ')\nRoles: ' + c.actores.join(' ; ') + '\nObjetivo: ' + t(c.descripcion)); for (const f of c.funcs) console.log('  ' + f.id + ' ' + t(f.nombre)); }
  for (const f of c.funcs) if (F.has(f.id.toUpperCase())) {
    console.log('## ' + f.id + ' · ' + f.nombre + ' [' + c.id + ' ' + c.nombre + ']\nRoles: ' + t(f.actor) + '\nQué ve y qué puede hacer: ' + t(f.descripcion));
    f.siFalla.slice(0, 6).forEach(x => console.log('  si falla: ' + t(x)));
    f.criterios.slice(0, 4).forEach(x => console.log('  ' + x.id + ': ' + t(x.texto))); if (f.rn.length) console.log('Reglas: ' + f.rn.join(', '));
  }
}
const reglas = s.capacidades.flatMap(c => c.rns.map(r => [r, c.id])).concat(s.modelos.flatMap(m => m.rns.map(r => [r, m.id])), s.reglas_generales.map(r => [r, 'reglas-generales']));
for (const [r, de] of reglas) if (R.has(r.id.toUpperCase())) console.log('## ' + r.id + ' · ' + (r.nombre || '') + ' [' + de + ']\n' + t(r.texto));
for (const m of s.modelos) for (const i of m.inds) if (I.has(i.id.toUpperCase())) {
  console.log('## ' + i.id + ' · ' + i.nombre + ' [' + m.id + ' ' + m.nombre + ']');
  for (const [k, v] of Object.entries(i.campos)) console.log('  ' + k + ': ' + t(v));
  for (const cv of i.cv) console.log('  ' + cv.id + ': ' + t(cv.texto));
}
