'use strict';
const path = require('path');
const U = require('./_comun');

const EXT = /\.(ts|tsx|js|jsx|mjs|cjs|vue|svelte|cs|java|kt|py|go|php|rb)$/;
const ES_PRUEBA = /\.(spec|test|e2e-spec|stories|d)\.(ts|tsx|js|jsx)$|_test\.(go|py)$|(^|[A-Z_.])Tests?\.(cs|java|kt)$|^test_.*\.py$/;
const DIR_PRUEBA = /(^|\/)(__tests__|__mocks__|tests?|e2e|cypress|playwright|fixtures|migrations?|migraciones)(\/|$)/;
const COMENTARIOS = /\/\*[\s\S]*?\*\/|(^|[^:\\'"`])\/\/[^\n]*/g;
const MAX_BYTES = 400000;
const CONFIRMADO_DESDE = 5; // archivos con la convención que lo confirman sin construcción explícita

const cat = () => U.leerJson(path.join(U.ASSETS, 'patrones.json'), { patrones: [] }).patrones;

function escanear(repo, f) {
  const raices = [];
  for (const b of f.backend || []) raices.push({ dir: b.src, capa: 'backend' });
  for (const x of f.frontend || []) raices.push({ dir: x.src, capa: 'frontend' });
  if (!raices.length) raices.push({ dir: '.', capa: '' });
  const out = []; const vistos = new Set();
  for (const r of raices) {
    const base = path.join(repo, r.dir);
    for (const p of U.recorrer(base, n => EXT.test(n) && !ES_PRUEBA.test(n), { max: 30000 })) {
      const rel = U.rel(repo, p); const relRaiz = U.rel(base, p);
      if (vistos.has(rel) || DIR_PRUEBA.test(relRaiz)) continue;
      vistos.add(rel); out.push({ rel, relRaiz, capa: r.capa, src: null });
    }
  }
  return out;
}
function fuente(repo, f) {
  if (f.src === null) { const s = U.leer(path.join(repo, f.rel)); f.src = s.length > MAX_BYTES ? '' : f.rel.endsWith('.py') ? s.replace(/^\s*#[^\n]*$/gm, '') : s.replace(COMENTARIOS, '$1'); }
  return f.src;
}
// De carpetas distintas: que se vea que el patrón recorre el sistema y no un solo módulo.
function ejemplos(lista, n = 3) {
  const orden = [...new Set(lista)].sort(); const porDir = new Map();
  for (const r of orden) { const d = path.posix.dirname(r); if (!porDir.has(d)) porDir.set(d, r); }
  const out = [...porDir.values()].slice(0, n);
  for (const r of orden) { if (out.length >= n) break; if (!out.includes(r)) out.push(r); }
  return out;
}

function evaluarGrupo(g, ctx) {
  const rxA = g.archivo ? new RegExp(g.archivo, 'i') : null; const rxT = g.texto ? new RegExp(g.texto, 'g') : null;
  const evid = []; let porTexto = false;
  for (const f of ctx.archivos) {
    if (g.en && f.capa && f.capa !== g.en) continue;
    if (rxA && rxA.test(f.relRaiz)) evid.push({ archivo: f.rel, simbolo: '' });
    if (rxT) { for (const m of fuente(ctx.repo, f).matchAll(rxT)) { porTexto = true; evid.push({ archivo: f.rel, simbolo: g.simbolos === false ? '' : (m.slice(1).find(Boolean) || '') }); } }
  }
  const deps = (g.dep || []).filter(d => (g.en === 'backend' ? ctx.depsB.has(d) : g.en === 'frontend' ? ctx.depsF.has(d) : ctx.depsB.has(d) || ctx.depsF.has(d)));
  const archivos = [...new Set(evid.map(e => e.archivo))];
  const cuenta = {}; for (const e of evid) if (e.simbolo) cuenta[e.simbolo] = (cuenta[e.simbolo] || 0) + 1;
  const simbolos = Object.entries(cuenta).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([s]) => s);
  return { rotulo: g.rotulo, n: g.unidad === 'ocurrencias' ? evid.length : archivos.length, archivosN: archivos.length, ejemplos: ejemplos(archivos), simbolos, deps, porTexto };
}
function evaluarCatalogo(p, ctx) {
  const gs = (p.grupos || []).map(g => evaluarGrupo(g, ctx));
  const ok = g => g.n >= 1 || g.deps.length > 0;
  const hayDeps = gs.some(g => g.deps.length > 0); const peso = gs.reduce((s, g) => s + g.n, 0);
  const cumple = (p.modo === 'todos' ? gs.every(ok) : gs.some(ok)) && (peso >= (p.minimo || 1) || hayDeps);
  if (!cumple) return { cumple: false, motivo: 'evidencia insuficiente (' + peso + ' de ' + (p.minimo || 1) + (hayDeps ? '' : ', sin dependencia declarada') + ')' };
  const confirmado = hayDeps || gs.some(g => g.porTexto && g.n >= 1) || peso >= CONFIRMADO_DESDE;
  const evidencia = gs.filter(ok).map(g => ({ rotulo: g.rotulo, n: g.n, archivos: g.archivosN, ejemplos: g.ejemplos, simbolos: g.simbolos, deps: g.deps }));
  return { cumple: true, confianza: confirmado ? 'confirmado' : 'probable', evidencia, peso };
}

const nombreMarco = m => (m ? m.marco + (m.version ? ' ' + m.version : '') : '');
const DERIVADOS = {
  'cliente-servidor': c => {
    const fe = (c.f.frontend || [])[0]; const be = (c.f.backend || [])[0];
    if (!fe || !be || !['React', 'Vue', 'Angular', 'Svelte', 'Solid'].includes(fe.marco)) return null;
    const pant = c.a.modulos.reduce((s, m) => s + m.paginas.length, 0);
    return [{ rotulo: 'Interfaz', texto: nombreMarco(fe) + ' en el navegador' + (pant ? ', con ' + pant + ' pantallas' : '') },
      { rotulo: 'API', texto: nombreMarco(be) + (c.a.backend ? ', que expone ' + c.a.backend.endpoints + ' endpoints HTTP' : '') }];
  },
  'api-rest': c => {
    const b = c.a.backend; if (!b || !b.endpoints || c.depsB.has('strawberry-graphql') || c.depsB.has('graphene')) return null;
    const out = [{ rotulo: 'Recursos', texto: b.endpoints + ' endpoints en ' + b.controllers + ' routers' + (b.prefijo ? ', bajo el prefijo `' + b.prefijo + '`' : '') }];
    if ((b.pipeline || []).some(p => /Documentaci[oó]n del API/i.test(p.titulo))) out.push({ rotulo: 'Contrato', texto: 'publicado con OpenAPI / Swagger' });
    return out;
  },
  'monolito-modular': c => {
    if ((c.f.backend || []).length !== 1 || c.a.modulos.length < 3) return null;
    const cod = c.a.conexiones.filter(x => x.tipo === 'cod').length;
    const out = [{ rotulo: 'Estructura', texto: c.a.modulos.length + ' módulos de código en ' + c.a.dominios.length + ' bloques, dentro de una sola aplicación (`' + c.f.backend[0].ruta + '`)' }];
    if (cod) out.push({ rotulo: 'Comunicación', texto: cod + ' conexiones entre módulos por importación directa de código: se llaman dentro del mismo proceso, no por red' });
    return out;
  },
  'servicios-independientes': c => ((c.f.backend || []).length >= 2 ? [{ rotulo: 'Aplicaciones backend', texto: c.f.backend.map(b => nombreMarco(b) + ' (`' + b.ruta + '`)').join(' · ') }] : null),
  'integracion-externa': c => {
    const ex = c.a.externos || []; if (!ex.length) return null;
    const ent = ex.filter(e => e.tipo === 'entrada').length;
    return [{ rotulo: 'Sistemas', texto: ex.length + ' (a los que el sistema llama: ' + (ex.length - ent) + ' · que llaman al sistema: ' + ent + ')' },
      { rotulo: 'Quiénes', texto: ex.slice(0, 5).map(e => U.recortar(e.nombre, 70)).join('; ') + (ex.length > 5 ? '; y ' + (ex.length - 5) + ' más' : '') }];
  },
  'bd-compartida': c => {
    const d = c.a.datos; if (!d || !d.motor || d.tablas.length < 2 || (c.f.backend || []).length > 1) return null;
    const tab = c.a.conexiones.filter(x => x.tipo === 'tab').length;
    const out = [{ rotulo: 'Base de datos', texto: d.motor + (d.orm ? ' con ' + d.orm : '') + ': ' + d.tablas.length + ' tablas y ' + d.tablas.reduce((s, t) => s + t.fks.length, 0) + ' claves foráneas' }];
    if (tab) out.push({ rotulo: 'Acoplamiento', texto: tab + ' conexiones entre módulos por tablas que comparten' });
    return out;
  },
  migraciones: c => { const m = c.f.migraciones; return m && m.archivos.length >= 2 ? [{ rotulo: 'Scripts', texto: m.archivos.length + ' migraciones ordenadas' + (m.carpetas.length ? ' en ' + m.carpetas.slice(0, 2).map(x => '`' + x + '`').join(', ') : '') }] : null; },
  monorepo: c => {
    const apps = (c.f.backend || []).map(b => 'API ' + b.marco + ' (`' + b.ruta + '`)').concat((c.f.frontend || []).map(x => 'interfaz ' + x.marco + ' (`' + x.ruta + '`)'));
    return apps.length >= 2 ? [{ rotulo: 'Aplicaciones en el mismo repositorio', texto: apps.join(' · ') }] : null;
  },
};
const EXTRAS = {
  pipeline: c => ((c.a.backend && c.a.backend.pipeline) || []).length ? [{ rotulo: 'Pasos documentados de cada petición', texto: c.a.backend.pipeline.map(p => p.titulo).join(' → ') }] : [],
};

function calcular(repo, f, a, ajustes = {}) {
  const AJ = ajustes.patrones || {}; const excluir = new Set(AJ.excluir || []);
  const archivos = escanear(repo, f);
  const ctx = { repo, f, a, archivos, depsB: new Set(f.backendLibs || []), depsF: new Set((f.frontend || []).flatMap(x => x.libs || [])) };
  const out = { arquitectura: [], diseno: [], noDetectados: [], escaneados: { archivos: archivos.length, raices: [...new Set(archivos.map(x => x.capa || 'repositorio'))] } };
  for (const p of cat()) {
    if (excluir.has(p.id)) continue;
    let r;
    if (p.derivado) { const ev = DERIVADOS[p.derivado] && DERIVADOS[p.derivado](ctx); r = ev ? { cumple: true, confianza: 'confirmado', evidencia: ev } : { cumple: false, motivo: 'no hay datos que lo respalden' }; }
    else r = evaluarCatalogo(p, ctx);
    if (!r.cumple) { out.noDetectados.push({ id: p.id, nombre: p.nombre, motivo: r.motivo }); continue; }
    if (p.extra && EXTRAS[p.extra]) r.evidencia = r.evidencia.concat(EXTRAS[p.extra](ctx));
    out[p.tipo === 'arquitectura' ? 'arquitectura' : 'diseno'].push({ id: p.id, tipo: p.tipo, nombre: p.nombre, capa: p.capa, que_es: p.que_es, aporta: p.aporta, confianza: r.confianza, evidencia: r.evidencia });
  }
  for (const x of AJ.agregar || []) {
    if (!x || !x.nombre || !x.que_es || !Array.isArray(x.evidencia) || !x.evidencia.length || !x.evidencia.every(e => e && e.texto)) { U.aviso('ajustes.patrones.agregar: «' + ((x && x.nombre) || '?') + '» se ignoró (faltan nombre, que_es o evidencia con texto).'); continue; }
    out[x.tipo === 'arquitectura' ? 'arquitectura' : 'diseno'].push({ id: x.id || U.slug(x.nombre), tipo: x.tipo === 'arquitectura' ? 'arquitectura' : 'diseno', nombre: x.nombre, capa: x.capa || 'Transversal', que_es: x.que_es, aporta: x.aporta || '', confianza: 'declarado', evidencia: x.evidencia.map(e => ({ rotulo: e.rotulo || 'Evidencia', texto: e.texto })) });
  }
  out.total = out.arquitectura.length + out.diseno.length; out.catalogo = cat().length;
  return out;
}
const compacto = P => ({ total: P.total, catalogo: P.catalogo, arquitectura: P.arquitectura.map(x => x.id + ' (' + x.confianza + ')'), diseno: P.diseno.map(x => x.id + ' (' + x.confianza + ')'), escaneados: P.escaneados.archivos });

const CONF = { confirmado: ['Confirmado en el código', 'pat-conf-ok'], probable: ['Probable (por convención de nombres)', 'pat-conf-pr'], declarado: ['Declarado con evidencia propia', 'pat-conf-ok'] };
function lineaEvidencia(e) {
  if (e.texto) return '<strong>' + U.esc(e.rotulo) + ':</strong> ' + U.mdLinea(e.texto);
  const ej = (e.ejemplos || []).map(x => '<code>' + U.esc(x) + '</code>').join(', ');
  const mas = e.archivos > (e.ejemplos || []).length ? ' y ' + (e.archivos - e.ejemplos.length) + ' más' : '';
  const nombres = (e.simbolos || []).length ? ' · nombres: ' + e.simbolos.map(s => '<code>' + U.esc(s) + '</code>').join(', ') : '';
  const deps = (e.deps || []).length ? ' · dependencia declarada: ' + e.deps.map(s => '<code>' + U.esc(s) + '</code>').join(', ') : '';
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  return e.n ? '<strong>' + U.esc(cap(e.rotulo)) + ':</strong> ' + e.n + (ej ? ' — ' + ej + mas : '') + nombres + deps : '<strong>' + U.esc(cap(e.rotulo)) + ':</strong> no hay archivos propios con la construcción, pero el manifiesto la declara' + deps;
}
function resumenEvidencia(p) {
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  return U.recortar(p.evidencia.map(e => (e.texto ? e.rotulo + ': ' + U.textoPlano(e.texto) : cap(e.rotulo) + ': ' + (e.n || 'dependencia declarada'))).join(' · '), 150);
}
function html(P, CA = {}) {
  if (!P || !P.total) return '';
  const notas = CA.patrones || {}; const todos = P.arquitectura.concat(P.diseno);
  const intro = CA.patrones_intro ? U.mdLinea(CA.patrones_intro)
    : 'Se buscó en el código ' + P.catalogo + ' patrones conocidos y solo se listan los ' + P.total + ' que tienen evidencia (' + P.arquitectura.length + ' de arquitectura y ' + P.diseno.length + ' de diseño). «Confirmado» significa que lo prueba una dependencia, una interfaz, un decorador o una construcción del código, o que lo siguen muchos archivos; «Probable», que solo coincide la convención de nombres en pocos archivos.';
  const fila = p => '<tr><td><a class="chip" href="#arq-pat-' + U.esc(p.id) + '">' + U.esc(p.nombre) + '</a></td><td>' + (p.tipo === 'arquitectura' ? 'Arquitectura' : 'Diseño') + '</td><td>' + U.esc(p.capa) + '</td><td>' + U.esc(resumenEvidencia(p)) + '</td><td><span class="pat-conf ' + CONF[p.confianza][1] + '">' + CONF[p.confianza][0].split(' ')[0] + '</span></td></tr>';
  const tarjeta = p => '<details class="pat pat-' + (p.tipo === 'arquitectura' ? 'arq' : 'dis') + '" id="arq-pat-' + U.esc(p.id) + '" data-search="' + U.esc((p.nombre + ' ' + p.capa + ' ' + p.que_es).toLowerCase()) + '"><summary><span class="pat-nombre">' + U.esc(p.nombre) + '</span> <span class="pat-chip">' + U.esc(p.capa) + '</span> <span class="pat-conf ' + CONF[p.confianza][1] + '">' + U.esc(CONF[p.confianza][0]) + '</span></summary>' +
    '<div class="pat-body"><p><strong>Qué es.</strong> ' + U.mdLinea(p.que_es) + '</p>' + (p.aporta ? '<p><strong>Qué aporta.</strong> ' + U.mdLinea(p.aporta) + '</p>' : '') +
    (notas[p.id] ? '<p class="pat-nota"><strong>En este sistema.</strong> ' + U.mdLinea(notas[p.id]) + '</p>' : '') +
    '<p class="field-label">Dónde se ve en el código</p><ul class="pat-evid">' + p.evidencia.map(e => '<li>' + lineaEvidencia(e) + '</li>').join('') + '</ul></div></details>';
  const grupo = (tit, lista) => (lista.length ? '<h5 class="pat-grupo">' + tit + ' (' + lista.length + ')</h5><div class="pat-lista">' + lista.map(tarjeta).join('') + '</div>' : '');
  return '<div class="pat-block" id="arq-patrones"><h4>Patrones de arquitectura y de diseño</h4><p>' + intro + '</p>' +
    '<div class="table-scroll"><table class="pat-tabla"><thead><tr><th scope="col">Patrón</th><th scope="col">Tipo</th><th scope="col">Capa</th><th scope="col">Evidencia</th><th scope="col">Confianza</th></tr></thead><tbody>' + todos.map(fila).join('') + '</tbody></table></div>' +
    grupo('Patrones de arquitectura', P.arquitectura) + grupo('Patrones de diseño', P.diseno) +
    '<p class="diagram-source">Fuente: código del backend y del frontend, manifiestos de dependencias y datos extraídos (' + P.escaneados.archivos + ' archivos de código revisados, sin pruebas ni migraciones). La cantidad indica en cuántos archivos aparece; los nombres y rutas son ejemplos, no una lista completa.</p></div>';
}

module.exports = { calcular, compacto, html };
