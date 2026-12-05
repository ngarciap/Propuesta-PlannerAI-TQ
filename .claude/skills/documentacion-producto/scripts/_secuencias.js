'use strict';
const U = require('./_comun');

const MAX_SECUENCIAS = 10;
const GENERICOS = /^(sistema|usuario|usuarios|cualquier|todo|todos|el sistema|la aplicaci[oó]n|aplicaci[oó]n|frontend|backend|cliente web)$/i;
const CRITICOS = /cierre|cerrar|env[ií]o|enviar|autoriz|anula|integra|transacci|seguridad|pago|factura|bloque|reenv|aprob|despacho|carga|recepci|devoluci|conciliaci|aprovisiona|sincroniz/i;
// Lo de solo lectura no es un flujo de negocio con hand-offs: no cuenta como secuencia.
const SOLO_LECTURA = /^(filtrar|ver|consultar|listar|visualizar|mostrar|buscar|b[uú]squeda|refrescar|paginaci[oó]n|reporte|informe|dashboard|listado|detalle|vista|trazabilidad|consolidado|proforma|exportar|descargar|imprimir|display|simulaci[oó]n|prueba)\b/i;
const PARASITAS = /^(servicio|servicios|http|externo|externos|sistema|sistemas|llaman|corporativo|corporativos|recibe|reciben|listas|cerradas|cuando|para|desde|otros|entrada|api|key|clave)$/;

const plano = t => U.sinTildes(U.textoPlano(t || '')).toLowerCase();
const palabra = (txt, w) => new RegExp('(?<![a-z0-9])' + w + '(?![a-z0-9])').test(txt);

function actoresDe(txt) {
  const t = U.textoPlano(txt || '').replace(/\([^)]*\)/g, ' ').replace(/\*+/g, '').replace(/\s+/g, ' ');
  const out = new Map();
  for (const p of t.split(/,|;|\s\+\s|\s\/\s|\sy\s|\so\s/)) {
    const x = p.trim().replace(/[.:]+$/, '');
    if (x.length < 3 || x.length > 48 || !/^[A-ZÁÉÍÓÚÑ]/.test(x)) continue;
    const k = U.sinTildes(x).toLowerCase();
    if (GENERICOS.test(k)) { out.set('sistema', 'Sistema'); continue; }
    out.set(k, x);
  }
  return [...out.values()];
}

function mencion(texto, id) {
  const e = id.replace(/[-.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('(?<![\\w-])' + e + '(?![\\w-])').test(texto);
}

function candidatas(s, a) {
  const caps = s.capacidades; const ext = ((a && a.externos) || []).filter(e => e.tipo !== 'entrada');
  const sinParen = n => n.replace(/\s*\([^)]*\)/g, '').trim();
  const tokensExt = ext.map(e => ({ nombre: sinParen(e.nombre), toks: U.sinTildes(sinParen(e.nombre)).toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 4 && !PARASITAS.test(w)) }));
  const grupos = new Map();
  for (const c of caps) for (const f of c.funcs) {
    const flujoTxt = [f.nombre, f.descripcion, ...f.siFalla].join(' ');
    if (!f.criterios.length && !f.descripcion) continue;
    const actores = actoresDe(f.actor).filter(x => !/^sistema$/i.test(x));
    const otros = caps.filter(o => o.id !== c.id && mencion(flujoTxt, o.id)).map(o => o.id);
    const txt = plano(flujoTxt + ' ' + f.actor);
    const ext2 = [...new Set(tokensExt.filter(e => e.toks.some(w => palabra(txt, w))).map(e => e.nombre))];
    const participantes = new Set(actores.map(x => U.sinTildes(x).toLowerCase()));
    if (participantes.size + otros.length + ext2.length < 2) continue;
    if (SOLO_LECTURA.test(f.nombre) || (/^crud\b/i.test(f.nombre) && !otros.length && !ext2.length)) continue;
    const critico = (CRITICOS.test(f.nombre) ? 3 : 0) +(CRITICOS.test(f.descripcion || '') ? 1 : 0) + Math.min(f.rn.length, 10) * 0.3 + Math.min(f.criterios.length, 8) * 0.2;
    const puntaje = Math.round((3 * Math.min(otros.length, 4) + 3 * ext2.length + 1.5 * Math.min(participantes.size, 3) + critico) * 10) / 10;
    const clave = [c.id, [...participantes].sort().join('|'), otros.slice().sort().join('|'), ext2.slice().sort().join('|')].join('#');
    const g = grupos.get(clave) || { capacidad: c.id, titulo: f.nombre, funcs: [], actores, modulos: otros, externos: ext2, puntaje: 0 };
    g.funcs.push(f.id); if (puntaje > g.puntaje) { g.puntaje = puntaje; g.titulo = f.nombre; }
    grupos.set(clave, g);
  }
  return [...grupos.values()].sort((x, y) => y.puntaje - x.puntaje);
}

// Tope de 2 por capacidad en la primera vuelta, por diversidad; luego se completa.
function seleccionar(lista, max = MAX_SECUENCIAS) {
  const elegidas = []; const porCap = {};
  for (const x of lista) { if (elegidas.length >= max) break; if ((porCap[x.capacidad] || 0) >= 2) continue; elegidas.push(x); porCap[x.capacidad] = (porCap[x.capacidad] || 0) + 1; }
  for (const x of lista) { if (elegidas.length >= max) break; if (!elegidas.includes(x)) elegidas.push(x); }
  return elegidas.sort((p, q) => q.puntaje - p.puntaje).map((x, i) => Object.assign({ id: 'S' + String(i + 1).padStart(2, '0') }, x));
}

const CRITERIO = 'Una secuencia es un flujo de negocio de una capacidad que reúne 2 o más participantes entre actores, otros módulos citados en su flujo y sistemas externos; las funcionalidades de una misma capacidad con los mismos participantes cuentan como una. Se generan todas si hay hasta ' + MAX_SECUENCIAS + '; si hay más, las ' + MAX_SECUENCIAS + ' de mayor puntaje (3 por cada módulo o sistema externo que cruza, 1,5 por actor hasta 3, más criticidad por reglas, criterios y palabras de cierre, envío, autorización o integración, ; las consultas, filtros y reportes de solo lectura no cuentan), con máximo 2 por capacidad en la primera vuelta.';

function calcular(s, a) {
  const todas = candidatas(s, a); const sel = seleccionar(todas);
  return { maximo: MAX_SECUENCIAS, candidatas: todas.length, requeridas: Math.min(todas.length, MAX_SECUENCIAS), criterio: CRITERIO, seleccionadas: sel, todas };
}
function compacto(r) {
  return { candidatas: r.candidatas, requeridas: r.requeridas, maximo: r.maximo, criterio: r.criterio,
    seleccionadas: r.seleccionadas.map(x => ({ id: x.id, titulo: x.titulo, capacidad: x.capacidad, funcs: x.funcs.slice(0, 6), participantes: x.actores.slice(0, 5), modulos: x.modulos.slice(0, 4), externos: x.externos.slice(0, 3), puntaje: x.puntaje })) };
}
module.exports = { calcular, compacto, MAX_SECUENCIAS };
