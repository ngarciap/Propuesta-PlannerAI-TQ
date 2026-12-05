#!/usr/bin/env node
'use strict';
const fs = require('fs');
const path = require('path');
const U = require('./_comun');
const { esc, mdLinea, textoPlano } = U;
const ICONOS = require('./_iconos');
const INFRA = require('./_infra');
const PATRONES = require('./_patrones');
const AREAS = require('./_areas');
const PROD = require('./_producto');

const AYUDA = `
armar_reporte.js — Arma <salida>/PRODUCT.html (un solo archivo; red solo para Mermaid con SRI y la fuente Titillium Web).
Lee <salida>/datos/*.json, <salida>/contenido.json (textos de negocio del agente), <salida>/PRODUCT.md (once secciones para
Soporte) y <salida>/ajustes.json (áreas de negocio, nombres, copias del HTML). Lo que contenido.json no trae se completa con
texto tomado de la especificación y se marca como automático en datos/armado.json.

Uso:  node scripts/armar_reporte.js --salida <carpeta> [--contenido <json>] [--producto <PRODUCT.md>] [--html <archivo.html>]
      node scripts/armar_reporte.js --salida <carpeta> --esqueleto     escribe contenido.json con la lista de módulos para completar
`;

const MERMAID = `<script src="${U.MERMAID.src}" integrity="${U.MERMAID.integrity}" crossorigin="anonymous"></script>`;
const FUENTES = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="${U.FUENTE_WEB}" rel="stylesheet">`;
const FONDO_BARRA = '#0046AD'; // el mismo de .sidebar en assets/reporte.css
const ORGANIZACION = 'TECNOQUÍMICAS · TQ GRUPO';

function luminancia(hex) { const c = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
function logo() {
  const blanco = luminancia(FONDO_BARRA) < 0.4;
  const base = blanco ? 'logo-tq-blanco' : 'logo-tq';
  for (const ext of ['svg', 'png']) {
    const p = path.join(U.ASSETS, base + '.' + ext);
    if (U.existe(p)) { const buf = fs.readFileSync(p); return { uri: 'data:image/' + (ext === 'svg' ? 'svg+xml' : 'png') + ';base64,' + buf.toString('base64'), archivo: base + '.' + ext, version: blanco ? 'blanca' : 'a color' }; }
  }
  U.salir('Falta el logo obligatorio (' + base + '.svg o .png en ' + U.ASSETS + '). Regenéralo con scripts/generar_logo.py en su entorno temp/logo/.venv (references/logo.md, «Regenerar el logo»).');
}

function lbl(s, max = 55) {
  let t = String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ñ/g, 'n').replace(/Ñ/g, 'N')
    .replace(/[()[\]{}"'`;#<>|:]/g, ' ').replace(/[\r\n]+/g, ' ').replace(/[^\x20-\x7E]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[/\\]+/, '');
  if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '');
  return t || '-';
}
function revisarTopologia(texto) {
  const sal = {}, dec = new Set();
  for (const l of texto.split('\n')) { const m = l.match(/^\s*([A-Za-z0-9_]+)\s*(?:\{[^}]*\})?\s*(?:--[^>]*-->|-->\s*(?:\|[^|]*\|)?|==>|-\.->)\s*([A-Za-z0-9_]+)/); if (!m) continue; sal[m[1]] = (sal[m[1]] || 0) + 1; }
  texto.replace(/^\s*([A-Za-z0-9_]+)\{/gm, (_, id) => { dec.add(id); return _; });
  texto.replace(/([A-Za-z0-9_]+)\{[^}]*\}/g, (_, id) => { dec.add(id); return _; });
  return Object.keys(sal).filter(n => !dec.has(n) && sal[n] > 3).map(n => n + ' tiene ' + sal[n] + ' hijos');
}
function flujoAutomatico(cap, nombre) {
  const fs2 = cap.funcs; if (!fs2.length) return '';
  const L = ['flowchart TD', '  S0[' + lbl('Usuario ingresa a ' + nombre, 50) + ']'];
  const ramas = Math.min(3, fs2.length); const por = Math.ceil(fs2.length / ramas);
  for (let r = 0; r < ramas; r++) {
    const grupo = fs2.slice(r * por, (r + 1) * por); let prev = 'S0';
    grupo.forEach((f, i) => { const id = 'F' + r + '_' + i; L.push('  ' + id + '[' + lbl(f.nombre, 48) + ' ' + f.id + ']'); L.push('  ' + prev + ' --> ' + id); prev = id; });
  }
  L.push('  classDef main fill:#0046AD,color:#ffffff,stroke:#0046AD', '  class S0 main');
  return L.join('\n');
}

const campo = (label, html) => (html ? `<div class="field-label">${esc(label)}</div>${/^<(ul|ol|div|p|table)/.test(html) ? html : '<p>' + html + '</p>'}` : '');
const lista = (items, ord) => (items && items.length ? `<${ord ? 'ol' : 'ul'} class="compact">${items.map(i => '<li>' + i + '</li>').join('')}</${ord ? 'ol' : 'ul'}>` : '');
const icono = (I, n, cls) => `<svg class="${cls}" data-icon="${esc(I[n] ? n : 'modulo')}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(I[n] || I.modulo).replace(/'/g, '"')}</svg>`;
const tipoDiagrama = codigo => (/^\s*sequenceDiagram/.test(codigo) ? 'sequence' : /^\s*stateDiagram/.test(codigo) ? 'state' : 'flow');
const mermaidBloque = (titulo, texto, codigo, fuente, id, exec) => (exec
  ? `<div class="exec-diagram" data-diagrama="${tipoDiagrama(codigo)}"${id ? ` id="${esc(id)}"` : ''}><h5>${esc(titulo)}</h5><p class="exec-diagram-caption">${texto}</p><pre class="mermaid">${esc(codigo)}</pre></div>`
  : `<div class="diagram-block" data-diagrama="${tipoDiagrama(codigo)}"${id ? ` id="${esc(id)}"` : ''}><h4>${esc(titulo)}</h4><p>${texto}</p><pre class="mermaid">${esc(codigo)}</pre>${fuente ? `<p class="diagram-source">Fuente: ${fuente}</p>` : ''}</div>`);

function armar(o) {
  const salida = path.resolve(o.salida || 'Recursos/Documentacion/Producto'); const D = path.join(salida, 'datos');
  const f = U.leerJson(path.join(D, 'fuentes.json'), null); if (!f) U.salir('No existe ' + path.join(D, 'fuentes.json') + '. Corre antes: node scripts/extraer.js --repo <proyecto> --salida ' + salida);
  const s = U.leerJson(path.join(D, 'specs.json'), { capacidades: [] }); const a = U.leerJson(path.join(D, 'arquitectura.json'), null); const dg = U.leerJson(path.join(D, 'diagramas.json'), null);
  const pat = U.leerJson(path.join(D, 'patrones.json'), null);
  const cPath = o.contenido ? path.resolve(o.contenido) : path.join(salida, 'contenido.json'); const C = U.leerJson(cPath, {});
  const I = U.leerJson(path.join(U.ASSETS, 'iconos.json'), {});
  const AJ = U.leerJson(o.ajustes ? path.resolve(o.ajustes) : path.join(salida, 'ajustes.json'), {});
  const INF = U.leerJson(path.join(D, 'infra.json'), null);
  const INTEG = require('./_integraciones').fusionar(U.leerJson(path.join(D, 'integraciones.json'), []), ((C.arquitectura || {}).integraciones) || {});
  const avisos = []; const auto = { modulos: [], paginas: [] };
  const CM = C.modulos || {}; const CP = C.paginas || {};
  const PR = PROD.leer(o.producto ? path.resolve(o.producto) : path.join(salida, 'PRODUCT.md')); avisos.push(...PR.avisos);
  if (!PR.existe) avisos.push('No hay PRODUCT.md en la carpeta de salida: el informe sale sin las secciones para Soporte (roles, matriz de acceso, catálogo con ADO, guía, siglas, ambientes, MER y APIs).');
  const SEC = PR.secciones; const ctxMd = { mer: 0, avisos: [] };
  const sec = (n, opt) => PROD.seccionHtml(SEC[n], ctxMd, opt);
  const secs = ns => ns.map(n => sec(n)).join('');
  const proyecto = (C.proyecto && C.proyecto.nombre) || f.proyecto.nombre; const subtitulo = (C.proyecto && C.proyecto.subtitulo) || 'Reporte ejecutivo';

  const anclas = {}; const reg = (id, ancla) => { if (!anclas[id]) anclas[id] = ancla; };
  const AR = AREAS.calcular(s, AJ); avisos.push(...AR.avisos);
  const caps = AR.areas.map(ar => Object.assign(AREAS.fusionar(ar, s, (CM[ar.id] || {}).nombre), { key: 'modulo-' + ar.slug }));
  const areaDe = {}; for (const c of caps) for (const k of c.capacidades) areaDe[k.id] = c;
  for (const c of caps) for (const l of [c.funcs, c.rns, c.inds, c.lims]) for (const x of l) reg(x.id, x.id + '-' + c.slug);
  const tablas = a ? a.datos.tablas : [];
  const chipRef = (r, cap) => {
    const raw = String(r).trim(); if (!raw) return '';
    if (raw.startsWith('@')) return `<a class="chip" href="#${esc(raw.slice(1))}">${esc((PAGES[raw.slice(1)] || {}).label || raw.slice(1))}</a>`;
    if (raw.startsWith('#')) return `<a class="chip" href="${esc(raw)}">${esc(raw.slice(1))}</a>`;
    const [id, en] = raw.split('@'); const ancla = en ? id + '-' + (areaDe[en] ? areaDe[en].slug : (caps.find(x => x.id === en) || { slug: U.slug(en) }).slug) : (cap && anclaLocal(cap, id)) || anclas[id];
    if (!ancla) { avisos.push('Referencia sin destino: ' + raw); return `<span class="chip">${esc(id)}</span>`; }
    return `<a class="chip" href="#${esc(ancla)}">${esc(id)}</a>`;
  };
  const anclaLocal = (cap, id) => ([cap.funcs, cap.rns, cap.inds || [], cap.lims].some(l => l.some(x => x.id === id)) ? id + '-' + cap.slug : null);
  const PAGES = { dashboard: { label: 'Resumen ejecutivo', group: '' } };
  for (const c of caps) PAGES[c.key] = { label: (CM[c.id] && CM[c.id].nombre) || c.nombre, group: 'Módulos' };

  const secciones = [];
  const vistaToggle = key => `<div class="module-view-toggle"><button type="button" class="mv-btn active" data-view="resumen" data-view-target="${key}" aria-pressed="true" data-testid="reporte-${key}-resumen">Resumen ejecutivo</button><button type="button" class="mv-btn" data-view="tecnica" data-view-target="${key}" aria-pressed="false" data-testid="reporte-${key}-tecnica">Ver información técnica &rarr;</button></div>`;
  const arqDe = cap => (a ? a.modulos.filter(m => m.capacidades.some(x => cap.capacidades.some(k => k.id === x.id))) : []);
  const reqsAuto = k => k.funcs.map(fn => ({
    titulo: fn.nombre, requerimiento: U.indicativo(U.primerasFrases(fn.descripcion, 2, 100000)), reglas: fn.rn.slice(0, 3).map(id => { const r = s.capacidades.flatMap(x => x.rns).find(x => x.id === id); return r ? U.recortar(textoPlano(r.texto), 220) : null; }).filter(Boolean),
    criterio: fn.criterios[0] ? U.recortar(textoPlano(fn.criterios[0].texto), 260) : '', refs: [fn.id].concat(fn.rn.slice(0, 3)) }));
  const reqHtmlDe = (reqs, cap) => reqs.map(r => `<div class="req-card"><h4>${mdLinea(r.titulo)}</h4>${campo('Requerimiento funcional', mdLinea(r.requerimiento))}${r.reglas && r.reglas.length ? campo('Reglas de negocio aplicables', lista(r.reglas.map(mdLinea))) : ''}${campo('Criterio de aceptación', mdLinea(r.criterio || ''))}` +
    (r.gherkin && r.gherkin.dado && r.gherkin.cuando && r.gherkin.entonces ? `<div class="field-label">Escenario (Gherkin)</div><div class="gherkin-box"><div class="gherkin-line"><span class="gherkin-kw">Dado</span> ${mdLinea(r.gherkin.dado)}</div><div class="gherkin-line"><span class="gherkin-kw">Cuando</span> ${mdLinea(r.gherkin.cuando)}</div><div class="gherkin-line"><span class="gherkin-kw">Entonces</span> ${mdLinea(r.gherkin.entonces)}</div></div>` : '') +
    (r.refs && r.refs.length ? `<p class="cap-refs">${r.refs.map(x => chipRef(x, cap)).join('')}</p>` : '') + '</div>').join('');
  const flujoBloque = (c, k, nombre, cap, id) => {
    const fl = c.flujo && c.flujo.mermaid ? c.flujo.mermaid : flujoAutomatico(k, nombre); if (!fl) return '';
    const topo = revisarTopologia(fl); if (topo.length) avisos.push('Flujo de ' + nombre + ': más de 3 hijos en ' + topo.join(', ') + ' (reestructura en profundidad).');
    return mermaidBloque((c.flujo && c.flujo.titulo) || 'Flujo principal del proceso (vista simplificada)', `Vista general de las ${k.funcs.length} funcionalidades y sus principales reglas de negocio.`, fl, '', id, true);
  };
  const catPartes = {}; if (SEC[6]) { const md = SEC[6].md; const rx = /^###\s+.*?\{#catalogo-([\w-]+)\}\s*$/gm; const ms = [...md.matchAll(rx)];
    ms.forEach((m, i) => { catPartes[m[1]] = md.slice(m.index, i + 1 < ms.length ? ms[i + 1].index : md.length); }); }
  const catalogoDe = cap => (catPartes[cap.slug] ? '<div class="prod-seccion">' + PROD.renderizar(catPartes[cap.slug].replace(/^###[^\n]*\n/, ''), ctxMd) + '</div>' : '');
  for (const cap of caps) {
    const solo = cap.capacidades.length === 1 ? cap.capacidades[0] : null;
    const c = CM[cap.id] || (solo && CM[solo.id]) || {}; const nombre = PAGES[cap.key].label; const esAuto = [];
    const deCaps = cap.capacidades.map(k => CM[k.id] || {});
    const prop = c.proposito ? mdLinea(c.proposito) : (esAuto.push('propósito'), esc(textoPlano(cap.proposito || cap.descripcion)) || esc(nombre));
    const actCaps = [...new Set(deCaps.flatMap(x => x.actores || []))];
    const act = (c.actores && c.actores.length ? c.actores : actCaps.length ? actCaps : (esAuto.push('actores'), cap.actores)).slice(0, 14);
    let cuerpo;
    if ((c.requerimientos && c.requerimientos.length) || solo) {
      let reqs = c.requerimientos; if (!reqs || !reqs.length) { esAuto.push('requerimientos'); reqs = reqsAuto(cap); }
      if (!(c.flujo && c.flujo.mermaid)) esAuto.push('flujo');
      cuerpo = `<div class="req-grid">${reqHtmlDe(reqs, cap)}</div>` + flujoBloque(c, cap, nombre, cap, 'flujo-' + cap.slug);
    } else {
      cuerpo = cap.capacidades.map((k, i) => {
        const ck = deCaps[i]; const nk = ck.nombre || k.nombre; let reqs = ck.requerimientos;
        if (!reqs || !reqs.length) { esAuto.push('requerimientos de ' + k.id); reqs = reqsAuto(k); }
        if (!(ck.flujo && ck.flujo.mermaid)) esAuto.push('flujo de ' + k.id);
        return `<div class="cap-sub" id="sub-${esc(cap.slug)}-${esc(k.slug)}"><h3>${esc(nk)} <small>${esc(k.id)} · ${k.funcs.length} secciones</small></h3><div class="req-grid">${reqHtmlDe(reqs, cap)}</div>${flujoBloque(ck, k, nk, cap, 'flujo-' + cap.slug + '-' + k.slug)}</div>`;
      }).join('');
    }
    const dep = c.dependencias ? mdLinea(c.dependencias) : (esAuto.push('dependencias'), 'No declara dependencias con otros módulos en sus especificaciones.');
    const nFunc = cap.funcs.length;
    const riesgos = (c.riesgos || deCaps.flatMap(x => x.riesgos || [])).map(t => `<div class="risk-callout">${mdLinea(t)}</div>`).join('');
    const compone = cap.capacidades.length > 1 ? `<p class="tech-meta">Agrupa ${cap.capacidades.length} pantallas y procesos:${cap.capacidades.map(k => esc((CM[k.id] || {}).nombre || k.nombre)).join(' · ')}</p>` : '';
    const resumen = `<div class="exec-purpose"><h3>¿Qué hace este módulo?</h3><p>${prop}</p>${compone}</div>` +
      (act.length ? `<div class="exec-actores"><h3>¿Quién puede usar este módulo?</h3>${act.map(x => `<span class="actor-chip pill-rol-${PROD.colorDe(textoPlano(x).replace(/\s*\(.*$/, ''))}">${mdLinea(x)}</span>`).join('')}${(CP['usuarios-roles'] || SEC[3] || SEC[4]) ? ' <a class="chip" href="#usuarios-roles">Ver roles y permisos</a>' : ''}</div>` : '') +
      cuerpo + riesgos + `<div class="dep-card"><h4>Dependencias con otros módulos</h4><p>${dep}</p></div>`;
    const ficha = pares => { const f2 = pares.filter(([, v]) => v); return f2.length ? '<div class="table-scroll"><table class="ficha-tabla"><thead class="cab-oculta"><tr><th scope="col">Campo</th><th scope="col">Valor</th></tr></thead><tbody>' + f2.map(([k, v]) => '<tr><th scope="row">' + esc(k) + '</th><td>' + v + '</td></tr>').join('') + '</tbody></table></div>' : ''; };
    const fcard = fn => `<div class="func-card" id="${esc(fn.id + '-' + cap.slug)}" data-search="${esc((fn.id + ' ' + fn.nombre).toLowerCase())}"><h4>${esc(fn.id)} — ${esc(fn.nombre)}</h4>` +
      ficha([['Qué ve y qué puede hacer', mdLinea(fn.descripcion)], ['Roles', mdLinea(fn.actor)], ['Ruta de pantalla', fn.ruta ? '<code>' + esc(textoPlano(fn.ruta)) + '</code>' : ''],
        ['Filtros', lista(String(fn.filtros || '').split('\n').map(l => l.replace(/^[-*]\s+/, '')).filter(Boolean).map(mdLinea))], ['Indicadores', mdLinea(fn.indicadores)],
        ['Si falla', lista(fn.siFalla.map(mdLinea))], ['Reglas de negocio referenciadas', fn.rn.length ? fn.rn.map(x => chipRef(x, cap)).join('') : ''],
        ['Captura (data-testid)', fn.pagina ? '<code>' + esc(fn.pagina) + '</code>' : ''], ['Estado', mdLinea(fn.estado)], ['ADO', mdLinea(fn.ado)]]) +
      (fn.criterios.length ? `<div class="field-label">Posibles criterios de aceptación</div>${lista(fn.criterios.map(x => '<strong>' + esc(x.id) + '</strong> ' + mdLinea(x.texto)))}` : '') + '</div>';
    const resumenFuncs = cap.funcs.length ? '<div class="table-scroll"><table class="tabla-resumen"><thead><tr><th scope="col">ID</th><th scope="col">Sección</th><th scope="col">Roles</th><th scope="col">Ruta</th><th scope="col">Estado</th></tr></thead><tbody>' +
      cap.funcs.map(fn => `<tr><td><a class="chip" href="#${esc(fn.id + '-' + cap.slug)}">${esc(fn.id)}</a></td><td>${esc(fn.nombre)}</td><td>${mdLinea(fn.actor)}</td><td>${fn.ruta ? '<code>' + esc(textoPlano(fn.ruta)) + '</code>' : '—'}</td><td>${mdLinea(fn.estado) || '—'}</td></tr>`).join('') + '</tbody></table></div><p class="tech-meta">Detalle de cada sección (qué ve, reglas, indicadores y criterios):</p>' : '';
    const tablaTipo = (cls, l) => (l.length ? ['<div class="table-scroll"><table><thead><tr><th scope="col">ID</th><th scope="col">Nombre</th><th scope="col">Enunciado</th></tr></thead><tbody>' +
      l.map(x => `<tr class="${cls}" id="${esc(x.id + '-' + cap.slug)}" data-search="${esc((x.id + ' ' + (x.nombre || '')).toLowerCase())}"><td><strong>${esc(x.id)}</strong></td><td>${x.nombre ? esc(textoPlano(x.nombre)) : '—'}</td><td>${mdLinea(x.texto)}</td></tr>`).join('') + '</tbody></table></div>'] : []);
    const modelos = (cap.modelos || []).map(m => `<h5>${esc(m.id)} — ${esc(m.nombre)}</h5>` + ficha(Object.entries(m.campos).filter(([k]) => k !== 'Objetivo').map(([k, v]) => [k, lista(String(v).split('\n').map(l => l.replace(/^[-*]\s+/, '')).filter(Boolean).map(mdLinea))])));
    const grupos = [['Secciones de pantallas y procesos', cap.funcs.length ? [resumenFuncs].concat(cap.funcs.map(fcard)) : [], cap.funcs.length], ['Indicadores', tablaTipo('ind-row', cap.inds || []), (cap.inds || []).length],
      ['Modelo de datos del área', modelos, modelos.length], ['Reglas de negocio', tablaTipo('rn-row', cap.rns), cap.rns.length], ['Lo que no hace', tablaTipo('lim-row', cap.lims), cap.lims.length],
      ['Fuentes revisadas', cap.archivos.length ? ['<div class="table-scroll"><table><thead><tr><th scope="col">Especificación</th><th scope="col">Archivo</th></tr></thead><tbody>' + cap.archivos.map((p, i) => `<tr id="fuente-${cap.slug}-${i}"><td>${esc(path.posix.basename(p, '.md'))}</td><td><code>${esc(p)}</code></td></tr>`).join('') + '</tbody></table></div>'] : [], cap.archivos.length]];
    const catArea = catalogoDe(cap);
    const arq = arqDe(cap);
    const nota = ['Fuente: ' + cap.archivos.map(p => '<code>' + esc(p) + '</code>').join(', ') + '.', 'Cada sección funcional de un PAN es una funcionalidad; sus reglas, criterios e indicadores se toman literalmente de la especificación.',
      arq.length ? 'Código que lo implementa (carpetas citadas en `codigo` del PAN o dueño de su ruta): ' + arq.map(m => `<a class="chip" href="#arq-mod-${esc(m.id)}">${esc(m.nombre)}</a>`).join('') : 'Ningún módulo del código corresponde a las carpetas que citan sus PAN.'].concat((c.notas || deCaps.flatMap(x => x.notas || [])).map(mdLinea));
    const tecnica = `<p class="tech-meta">${nFunc} secciones · ${(cap.inds || []).length} indicadores · ${cap.rns.length} reglas de negocio · ${cap.lims.length} límites${cap.capacidades.length > 1 ? ' · ' + cap.capacidades.length + ' pantallas y procesos (' + cap.capacidades.map(k => esc(k.id)).join(', ') + ')' : ''}</p>` +
      (catArea ? '<div class="prod-catalogo-area"><h3>Catálogo de pantallas y procesos</h3>' + catArea + '</div>' : '') + `<div class="nota-metodologica"><h4>Nota metodológica</h4>${lista(nota)}</div><article class="modulo">` + grupos.filter(g => g[1].length).map(g => `<div class="tab-group"><h4>${g[0]} (${g[2]})</h4>${g[1].join('')}</div>`).join('') + '</article>';
    if (esAuto.length) auto.modulos.push(cap.id + ': ' + esAuto.join(', '));
    secciones.push(`<section class="page" data-page="${cap.key}" id="page-${cap.key}"><h2>${esc(nombre)}</h2>${vistaToggle(cap.key)}<div class="module-view" data-view-panel="resumen">${resumen}</div><div class="module-view" data-view-panel="tecnica" hidden>${tecnica}</div></section>`);
  }

  const pagina = (key, label, icon, P, extraResumen, extraTecnica) => {
    PAGES[key] = { label: P.titulo || label, group: key === 'conclusiones' ? 'Cierre' : 'Transversal', icon };
    const R = P.resumen || {}, T = P.tecnica || {};
    const tarjetas = (R.tarjetas || []).map(t => `<div class="req-card"><h4>${mdLinea(t.titulo)}</h4>${(t.campos || []).map(([l, v]) => campo(l, mdLinea(v))).join('')}${t.refs && t.refs.length ? `<p class="cap-refs">${t.refs.map(x => chipRef(x)).join('')}</p>` : ''}</div>`).join('');
    const avis = (R.avisos || []).map(v => `<div class="${({ riesgo: 'risk-callout', alerta: 'alert-box', advertencia: 'warn-box' })[v.tipo] || 'notice-box'}"${v.id ? ` id="${esc(v.id)}"` : ''}>${v.titulo ? '<h4>' + mdLinea(v.titulo) + '</h4>' : ''}${v.texto ? '<p>' + mdLinea(v.texto) + '</p>' : ''}${lista((v.items || []).map(mdLinea))}${v.refs ? '<p class="cap-refs">' + v.refs.map(x => chipRef(x)).join('') + '</p>' : ''}</div>`).join('');
    const stack = R.stack && R.stack.length ? `<div class="tech-stack-card"><h4>Tecnologías usadas</h4>${R.stack.map(([l, v]) => campo(l, mdLinea(v))).join('')}</div>` : '';
    const diag = (R.diagramas || []).map((d2, i) => mermaidBloque(d2.titulo, mdLinea(d2.texto || ''), d2.mermaid, d2.fuente ? mdLinea(d2.fuente) : '', key + '-diag-' + i)).join('');
    const resumen = (R.proposito ? `<div class="exec-purpose"><h3>${esc(R.proposito_titulo || '¿Qué muestra esta sección?')}</h3><p>${mdLinea(R.proposito)}</p></div>` : '') + (tarjetas ? `<div class="req-grid">${tarjetas}</div>` : '') + stack + avis + diag + (extraResumen || '');
    const pest = (T.pestanas || []).filter(p => (p.tarjetas || []).length).map(p => `<div class="tab-group"><h4>${esc(p.titulo)} (${p.tarjetas.length})</h4>${p.tarjetas.map((t, i) => `<div class="info-card" id="${esc(t.id || key + '-' + U.slug(p.titulo) + '-' + i)}"><h4>${mdLinea(t.titulo)}</h4>${(t.campos || []).map(([l, v]) => campo(l, mdLinea(v))).join('')}${t.refs ? campo('Referencias', '<p>' + t.refs.map(x => chipRef(x)).join('') + '</p>') : ''}</div>`).join('')}</div>`).join('');
    const tablasT = (T.tablas || []).map(t => `<h4>${esc(t.titulo || '')}</h4><div class="table-scroll"><table><thead><tr>${t.columnas.map(c2 => '<th scope="col">' + esc(c2) + '</th>').join('')}</tr></thead><tbody>${t.filas.map(r => '<tr>' + r.map((c2, ci) => '<td>' + (/^(rol|roles|actor|actores)\b/i.test(t.columnas[ci] || '') && !/t[eé]cnico|claim/i.test(t.columnas[ci] || '') ? String(c2).split(/\s*[\/,]\s*/).filter(Boolean).map(PROD.pillHtml).join(' ') : mdLinea(c2)) + '</td>').join('') + '</tr>').join('')}</tbody></table></div>`).join('');
    const tecnica = (T.meta ? `<p class="tech-meta">${mdLinea(T.meta)}</p>` : '') + `<div class="nota-metodologica"><h4>Nota metodológica</h4>${lista((T.nota || ['Contenido redactado desde las fuentes del proyecto.']).map(mdLinea))}</div>` + tablasT + (pest ? `<article class="modulo">${pest}</article>` : '') + (extraTecnica || '');
    secciones.push(`<section class="page" data-page="${key}" id="page-${key}"><h2>${esc(PAGES[key].label)}</h2>${vistaToggle(key)}<div class="module-view" data-view-panel="resumen">${resumen}</div><div class="module-view" data-view-panel="tecnica" hidden>${tecnica}</div></section>`);
  };

  const paginaSimple = (key, label, icon, group, html, lead) => {
    PAGES[key] = { label, group, icon };
    secciones.push(`<section class="page" data-page="${key}" id="page-${key}"><h2>${esc(label)}</h2>${lead ? '<p class="page-lead">' + lead + '</p>' : ''}${html}</section>`);
  };

  const arqHtml = () => {
    if (!a || !dg || !a.modulos.length) return '';
    PAGES.arquitectura = { label: 'Arquitectura del sistema', group: 'Transversal', icon: 'arquitectura' };
    const CA = C.arquitectura || {}; const cnt = {}; for (const x of a.conexiones) cnt[x.tipo] = (cnt[x.tipo] || 0) + 1; const ck = dg.checks.conexiones || {};
    let h = `<section class="page" data-page="arquitectura" id="page-arquitectura"><h2>Arquitectura del sistema</h2>` +
      `<p class="page-lead">${CA.intro ? mdLinea(CA.intro) : 'Vista generada del código del proyecto: ' + a.modulos.length + ' módulos agrupados en ' + a.dominios.length + ' bloques, ' + (a.backend ? a.backend.endpoints + ' endpoints, ' : '') + a.datos.tablas.length + ' tablas y ' + a.conexiones.length + ' conexiones entre módulos.'}</p>` +
      `<div class="diagram-block" id="arq-general"><h4>Arquitectura general por capas</h4><p>${CA.general ? mdLinea(CA.general) : 'De arriba abajo: quién usa el sistema, la aplicación web, el API con el recorrido que sigue cada petición y sus bloques de módulos, y la base de datos. A la derecha, los controles de seguridad, los sistemas externos y los archivos de despliegue. Un clic en un módulo abre su diagrama; un clic en un bloque muestra sus conexiones.'}</p><div class="svg-diagram">${dg.general}</div><p class="diagram-source">Fuente: código del backend y del frontend, manifiestos de dependencias y archivos de despliegue (extracción automática).</p></div>` +
      PATRONES.html(pat, CA) +
      `<div class="diagram-block cx-block" id="arq-conexiones"><h4>Conexiones entre todos los módulos</h4><p>${CA.conexiones ? mdLinea(CA.conexiones) : 'Cada flecha va del módulo que usa al módulo usado. El color y el trazo indican el tipo de conexión y el grosor, cuántas hay. Usa el filtro para ver uno o varios módulos o bloques, combinarlo con los tipos y decidir si ves todas sus conexiones, solo las que tienen entre sí o solo las que tienen con el resto.'}</p>${dg.conexiones.leyenda}${dg.conexiones.panel}<div class="svg-diagram">${dg.conexiones.svg}</div>` +
      `<p class="diagram-source">${a.conexiones.length} conexiones (${Object.entries(cnt).map(([k, v]) => v + ' ' + k).join(', ')}) · flechas trazadas por canales libres: ${ck.dibujadas || 0} de ${ck.conexiones || 0}, ${ck.cruces || 0} cruces sobre cajas.</p></div>` +
      `<h3>Arquitectura por módulo</h3><p>Cada diagrama muestra las pantallas, los controllers y servicios, las tablas del módulo y sus vecinos: a la izquierda los módulos que lo usan y a la derecha los que usa. Un clic en un vecino resalta sus conexiones; un segundo clic abre el diagrama de ese vecino.</p>`;
    for (const d of a.dominios) {
      h += `<p class="arq-dom-titulo">${esc(d.nombre)}</p><div class="arq-mod-list">`;
      for (const id of d.modulos) {
        const m = a.modulos.find(z => z.id === id); const md = dg.modulos[id]; if (!m || !md) continue; const ep = m.controladores.reduce((p, c2) => p + c2.endpoints.length, 0);
        const capsM = [...new Set(m.capacidades.map(x => areaDe[x.id]).filter(Boolean))];
        h += `<details class="arq-mod" id="arq-mod-${esc(id)}" data-search="${esc((m.nombre + ' ' + id + ' ' + m.dominio).toLowerCase())}"><summary>${esc(m.nombre)} <small>${ep} endpoints · ${m.paginas.length} pantallas · ${m.tablas.length} tablas · ${a.conexiones.filter(x => x.de === id || x.a === id).length} conexiones</small></summary>` +
          `<div class="diagram-block"><h4>Arquitectura del módulo ${esc(m.nombre)}</h4>${m.descripcion ? '<p>' + mdLinea(m.descripcion) + '</p>' : ''}<p>Carpeta:${m.carpetas.map(c2 => '<code>' + esc(c2) + '</code>').join(', ')}${capsM.length ? ' · Especificación: ' + capsM.map(c2 => `<a class="chip" href="#${c2.key}">${esc(PAGES[c2.key].label)}</a>`).join('') : ''}</p>${md.leyenda}${md.panel}<div class="svg-diagram">${md.svg}</div></div></details>`;
      }
      h += '</div>';
    }
    h += `<div class="nota-metodologica"><h4>Nota metodológica</h4>${lista(a.heuristicas.map(esc).concat(a.avisos.map(esc)).concat(['Los nombres de módulos y bloques salen de las carpetas del código y de los specs; se pueden ajustar sin tocar el código con el archivo de ajustes.']))}</div></section>`;
    return h;
  };
  const arquitectura = arqHtml(); if (arquitectura) secciones.push(arquitectura);

  const grupos = {};
  for (const d of (C.diagramas || [])) (grupos[d.grupo || 'Otros diagramas'] = grupos[d.grupo || 'Otros diagramas'] || []).push(mermaidBloque(d.titulo, mdLinea(d.texto || ''), d.mermaid, d.fuente ? mdLinea(d.fuente) : '', d.id));
  if (Object.keys(grupos).length) {
    PAGES.diagramas = { label: 'Flujos de punta a punta', group: 'Transversal', icon: 'diagrama' };
    secciones.push(`<section class="page" data-page="diagramas" id="page-diagramas"><h2>Flujos de punta a punta</h2><p class="page-lead">Procesos que atraviesan varios módulos: quién interviene, en qué orden y qué sistemas participan; el ciclo de vida de las entidades centrales y los intercambios con otros sistemas.</p>${Object.entries(grupos).map(([g, bl]) => '<h3>' + esc(g) + '</h3>' + bl.join('')).join('')}${tablas.length ? '<p><a class="chip" href="#otros-modelo-datos">Ver el modelo general de datos</a></p>' : ''}</section>`);
  }

  const sRoles = secs([3, 4]); const sAcceso = sec(5);
  if (CP['usuarios-roles'] || sRoles || sAcceso) pagina('usuarios-roles', 'Usuarios, roles y permisos', 'usuarios', CP['usuarios-roles'] || {}, sRoles, sAcceso);
  const sApis = sec(11);
  if (CP.integraciones) pagina('integraciones', 'Integraciones y APIs', 'integraciones', CP.integraciones, '', sApis);
  else if (sApis) paginaSimple('integraciones', 'Integraciones y APIs', 'integraciones', 'Transversal', sApis);
  const infraExtra = () => {
    if (!INF) return '';
    if ((((CP.infraestructura || {}).resumen || {}).diagramas || []).length) return '';
    if (INF.suficiente) {
      const CAr = C.arquitectura || {}; const fuenteInf = 'pipelines, archivos de despliegue, manifiestos y código del repositorio';
      const promo = CAr.promocion ? ' ' + mdLinea(CAr.promocion) : '';
      return (INF.pipelines.length ? mermaidBloque('Ambientes y despliegue', 'Cómo llega el código a cada ambiente: qué rama despliega a cuál, con qué pipeline y etapa, en qué entorno y con qué grupo de variables queda cada componente, y dónde se aloja. Solo consta lo que declaran los pipelines y los archivos de despliegue; no se dibujan servidores, regiones ni tipos de cómputo que no estén declarados.' + promo, INFRA.mermaidDespliegue(INF), fuenteInf, 'infra-despliegue') : '') +
        mermaidBloque('Componentes en ejecución y conexiones', mdLinea('Qué corre en cada ambiente y cómo se comunica. Cada flecha dice **qué** viaja, **cómo** (protocolo, formato, autenticación, verbo y ruta) y **cuándo** (disparador o frecuencia) cuando consta en el código, en los specs o en lo que se redactó; las flechas punteadas son respuestas que el sistema externo envía de vuelta.'), INFRA.mermaidEjecucion(INF, { a, integ: INTEG, libs: f.backendLibs }), fuenteInf + ' y specs', 'infra-diagrama');
    }
    return `<div class="notice-box" id="infra-sin-diagrama"><h4>Diagrama de infraestructura no generado</h4><p>No hay datos suficientes para dibujarlo sin inventar: ${esc(INF.motivo)}. El umbral es ${INF.umbral} de ${INF.total} elementos con constancia, incluyendo al menos un componente y una base de datos o un alojamiento declarado.</p></div>`;
  };
  const sAmb = sec(9);
  if (CP.infraestructura) pagina('infraestructura', 'Infraestructura, datos y tecnología', 'servidor', CP.infraestructura, infraExtra(), sAmb);
  else if ((f.stack.backend || []).length || (f.stack.frontend || []).length) {
    auto.paginas.push('infraestructura');
    const st = f.stack; const filas = [];
    if (st.backend.length) filas.push(['Backend', st.backend.join(' + ')]); if (st.frontend.length) filas.push(['Frontend', st.frontend.join(' + ')]);
    if (st.datos.length) filas.push(['Base de datos', st.datos.join(' · ') + (st.orm.length ? ' (acceso con ' + st.orm.join(', ') + ')' : '')]);
    const libs = Object.entries(st.librerias).filter(([k]) => !/Pruebas|Construcción/.test(k)).slice(0, 6).map(([k, v]) => k + ': ' + v.slice(0, 4).join(', ')); if (libs.length) filas.push(['Librerías o frameworks clave', libs.join(' · ')]);
    pagina('infraestructura', 'Infraestructura, datos y tecnología', 'servidor', { resumen: { stack: filas }, tecnica: { meta: f.despliegue.length + ' archivos de despliegue encontrados', nota: ['Tecnologías tomadas de los manifiestos de dependencias (solo lo declarado, versión mayor).', 'Archivos de despliegue listados por nombre; no se copian valores de variables ni secretos.'],
      pestanas: [{ titulo: 'Componentes de despliegue', tarjetas: f.despliegue.map(p => ({ titulo: path.posix.basename(p), campos: [['Archivo', '`' + p + '`']] })) }] } }, infraExtra(), sAmb);
  } else if (sAmb) pagina('infraestructura', 'Infraestructura, datos y tecnología', 'servidor', {}, '', sAmb);
  if (CP.operacion) pagina('operacion', 'Operación, seguridad y continuidad', 'escudo', CP.operacion);

  if (tablas.length) {
    PAGES['otros-modelo-datos'] = { label: 'Modelo de datos', group: 'Transversal', icon: 'datos' };
    const modDe = id => (a.modulos.find(m => m.id === id) || null);
    const grado = {}; for (const t of tablas) for (const fk of t.fks) { grado[t.nombre] = (grado[t.nombre] || 0) + 1; grado[fk.ref] = (grado[fk.ref] || 0) + 1; }
    const nucleo = Object.entries(grado).sort((p, q) => q[1] - p[1]).slice(0, 16).map(x => x[0]);
    let modeloGeneral = '';
    const sMer = sec(10, { sinTitulo: true });
    if (nucleo.length > 1 && !/class="mer-svg"/.test(sMer)) {
      const L = ['flowchart LR']; const nid = {}; nucleo.forEach((t, i) => { nid[t] = 'T' + i; L.push('  T' + i + '[' + lbl(t, 40) + ']'); });
      let n = 0; for (const t of tablas) if (nid[t.nombre]) for (const fk of t.fks) if (nid[fk.ref] && fk.ref !== t.nombre) { L.push('  ' + nid[t.nombre] + ' -->|' + lbl(fk.nombre || fk.col, 30) + '| ' + nid[fk.ref]); n++; }
      L.push('  classDef main fill:#0046AD,color:#ffffff,stroke:#0046AD', '  class ' + nid[nucleo[0]] + ' main');
      modeloGeneral = mermaidBloque('Modelo general (núcleo de datos)', `Vista simplificada de las ${nucleo.length} tablas más conectadas y sus ${n} relaciones reales (claves foráneas de los modelos SQLAlchemy) — no las ${tablas.length} tablas completas. Cada flecha va de la tabla que guarda la referencia a la tabla referenciada; el rótulo es el nombre de la clave o de la columna. La tabla resaltada es la más conectada (${esc(nucleo[0])}).`, L.join('\n'), 'modelos SQLAlchemy (Base.metadata)', 'modelo-general');
    }
    const refPor = {}; for (const t of tablas) for (const fk of t.fks) (refPor[fk.ref] = refPor[fk.ref] || []).push({ t: t.nombre, col: fk.col });
    const doms = [...new Set(tablas.map(t => { const m = modDe(t.modulo); return m ? m.dominio : 'Sin módulo'; }))];
    const cards = tablas.map(t => {
      const m = modDe(t.modulo); const dom = m ? m.dominio : 'Sin módulo';
      const rel = t.fks.map(fk => ({ dir: 'out', col: fk.col, other: fk.ref })).concat((refPor[t.nombre] || []).map(r => ({ dir: 'in', col: r.col, other: r.t })));
      return `<div class="ent-card" id="tabla-${esc(U.slug(t.nombre))}" data-domain="${esc(U.slug(dom))}" data-search="${esc((t.nombre + ' ' + (t.entidad || '') + ' ' + dom).toLowerCase())}"><h4>${esc(t.entidad || t.nombre)} <span class="ent-tag">${esc(t.nombre)}</span> <span class="badge ${t.vista ? 'badge-vista' : 'badge-tabla'}">${t.vista ? 'Vista' : 'Tabla'}</span></h4>` +
        campo('Módulo', m ? `<a class="chip" href="#arq-mod-${esc(m.id)}">${esc(m.nombre)}</a> · ${esc(dom)}` : 'Sin módulo de negocio (definida fuera de modules/)') + campo('Definida en', [t.archivo ? '<code>' + esc(t.archivo) + '</code>' : '', t.migracion ? 'migración <code>' + esc(t.migracion) + '</code>' : ''].filter(Boolean).join(' · ')) +
        (t.columnas.length ? campo('Columnas', `<div class="table-scroll"><table><thead><tr><th scope="col">Columna</th><th scope="col">Tipo</th><th scope="col">Clave</th><th scope="col">Nula</th></tr></thead><tbody>${t.columnas.map(c => `<tr><td>${esc(c.nombre)}</td><td>${esc(c.tipo)}</td><td>${c.pk ? 'PK' : ''}</td><td>${c.nulo ? 'sí' : ''}</td></tr>`).join('')}</tbody></table></div>`) : '') +
        (t.fks.length ? campo('Claves foráneas salientes', `<ul class="compact">${t.fks.map(fk => `<li class="fk-out"><code>${esc(fk.col)}</code> → <a class="chip" href="#tabla-${esc(U.slug(fk.ref))}">${esc(fk.ref)}</a>${fk.nombre ? ' <small>' + esc(fk.nombre) + '</small>' : ''}</li>`).join('')}</ul>`) : '') +
        ((refPor[t.nombre] || []).length ? campo('Referenciada por', `<ul class="compact">${refPor[t.nombre].map(r => `<li><a class="chip" href="#tabla-${esc(U.slug(r.t))}">${esc(r.t)}</a> (<code>${esc(r.col)}</code>)</li>`).join('')}</ul>`) : '') +
        (t.indices.length ? campo('Índices', `<ul class="compact">${t.indices.map(ix => `<li class="idx-item">${esc(ix.nombre || '(sin nombre)')}: ${esc(ix.columnas.join(', '))}${ix.unico ? ' · único' : ''}</li>`).join('')}</ul>`) : '') +
        (rel.length ? `<p><button type="button" class="rel-diagram-btn" data-rel='${esc(JSON.stringify(rel))}' data-title="${esc(t.nombre)}">Ver diagrama de relaciones</button></p>` : '') + '</div>';
    }).join('');
    const mig = f.migraciones.archivos;
    secciones.push(`<section class="page" data-page="otros-modelo-datos" id="page-otros-modelo-datos"><h2>Modelo de datos</h2><p class="page-lead">Tablas del sistema tomadas de los modelos SQLAlchemy del API (introspección de Base.metadata), con la revisión de Alembic que las crea${f.stack.datos.length ? ' (' + esc(f.stack.datos.join(', ')) + ')' : ''}.</p>` +
      `<div class="stat-grid"><div class="stat-tile"><span class="stat-num" data-stat="md-tablas">0</span><span class="stat-lbl">Tablas y vistas</span><span class="stat-sub" data-stat="md-tablas-breakdown"></span></div><div class="stat-tile"><span class="stat-num" data-stat="md-relaciones">0</span><span class="stat-lbl">Relaciones (FK)</span></div><div class="stat-tile"><span class="stat-num" data-stat="md-indices">0</span><span class="stat-lbl">Índices</span></div><div class="stat-tile"><span class="stat-num" data-stat="md-migraciones">0</span><span class="stat-lbl">Migraciones</span></div></div>` +
      (sMer ? '<h3>Modelo entidad-relación</h3>' + sMer : '') + modeloGeneral + `<h3>Explorador de tablas</h3><div class="md-tools"><input id="md-search" type="search" placeholder="Buscar tabla, entidad o bloque…" aria-label="Buscar tabla" data-testid="reporte-md-buscar"><span class="tech-meta"><b id="md-count">${tablas.length}</b> tablas</span></div><div class="md-tools">${doms.map(d => `<button type="button" class="domain-chip" data-domain="${esc(U.slug(d))}">${esc(d)}</button>`).join('')}</div>` +
      `<p class="md-empty" id="md-empty">No hay tablas que coincidan con la búsqueda.</p><div id="md-lista">${cards}</div>` +
      (mig.length ? `<h3>Migraciones (${mig.length})</h3><details class="info-mig"><summary>Ver la lista de revisiones de Alembic</summary><div class="table-scroll"><table><thead><tr><th scope="col">#</th><th scope="col">Archivo</th></tr></thead><tbody>${mig.map((m, i) => `<tr class="mig-row"><td>${i + 1}</td><td><code>${esc(m)}</code></td></tr>`).join('')}</tbody></table></div></details>` : '') + '</section>');
  }

  else if (SEC[10]) paginaSimple('otros-modelo-datos', 'Modelo de datos', 'datos', 'Transversal', sec(10, { sinTitulo: true }));

  if (SEC[6] && !Object.keys(catPartes).length) paginaSimple('catalogo', 'Catálogo de pantallas y procesos', 'lista', 'Soporte', sec(6, { sinTitulo: true }), 'Cada pantalla y proceso, con sus secciones, indicadores y el Work Item de Azure DevOps que registra la especificación.');
  if (SEC[7]) paginaSimple('guia-soporte', 'Guía rápida para Soporte', 'ayuda', 'Soporte', sec(7, { sinTitulo: true }), 'Problemas como los reporta el usuario: síntoma, diagnóstico, resolución y a quién escalar.');
  if (SEC[8]) paginaSimple('siglas', 'Diccionario de siglas', 'libro', 'Soporte', sec(8, { sinTitulo: true }));

  if (CP.conclusiones) pagina('conclusiones', 'Conclusiones', 'bandera', CP.conclusiones);
  else {
    auto.paginas.push('conclusiones');
    const lims = caps.filter(c => c.lims.length);
    pagina('conclusiones', 'Conclusiones', 'bandera', { resumen: { proposito_titulo: 'Síntesis del sistema', proposito: `El sistema se documenta en ${caps.length} módulos funcionales con ${caps.reduce((p, c) => p + c.funcs.length, 0)} funcionalidades y ${caps.reduce((p, c) => p + c.rns.length, 0)} reglas de negocio${a ? '; su código se organiza en ' + a.modulos.length + ' módulos técnicos agrupados en ' + a.dominios.length + ' bloques' : ''}.`,
      avisos: lims.length ? [{ tipo: 'nota', titulo: 'Lo que no hace, según la especificación', items: lims.map(c => `${PAGES[c.key].label}: ${c.lims.length}`), refs: lims.flatMap(c => c.lims.slice(0, 3).map(l => l.id + '@' + c.id)) }] : [] },
    tecnica: { nota: ['Síntesis calculada con las cifras de la especificación y del código; el agente la reemplaza con la redacción de negocio en contenido.json (paginas.conclusiones).'] } });
  }

  const D0 = C.dashboard || {};
  const ADO = U.datosAdo(f.git && f.git.remoto, AJ, s.configuracion && s.configuracion.ado); const NC = '<span class="no-consta">No consta</span>';
  const banda = '<div class="ficha-banda" data-testid="reporte-ficha-banda">' + [['Organización ADO', ADO.organizacion], ['Proyecto ADO', ADO.proyecto], ['Area Path', ADO.areaPath], ['Epic', ADO.epic],
    ['Pantallas y procesos', String(s.capacidades.length)], ['Fecha del informe', new Date().toLocaleDateString('es-CO', { day: '2-digit', month: '2-digit', year: 'numeric' })]]
    .map(([k, v]) => '<div><span class="fb-k">' + esc(k) + '</span><span class="fb-v">' + (v ? esc(v) : NC) + '</span></div>').join('') + '</div>';
  const remoto = U.remotoLimpio(f.git && f.git.remoto);
  const repo = remoto ? `<div class="repo-card"><span class="field-label">Repositorio de código</span><p><a href="${esc(remoto)}" target="_blank" rel="noopener">${esc(remoto)}</a></p>${f.git.rama ? `<p class="tech-meta">Rama actual: <code>${esc(f.git.rama)}</code>${f.git.commit ? ' · último commit <code>' + esc(f.git.commit.hash) + '</code> (' + esc(f.git.commit.fecha) + ')' : ''}</p>` : ''}</div>` : '';
  const tile = (k, lbl2, sub) => `<div class="stat-tile"><span class="stat-num" data-stat="${k}">0</span><span class="stat-lbl">${lbl2}</span>${sub ? `<span class="stat-sub" data-stat="${sub}"></span>` : ''}</div>`;
  const tiles = [tile('modulos', 'Módulos funcionales'), tile('func', 'Secciones de pantallas y procesos'), tile('ind', 'Indicadores (IND)'), tile('rn', 'Reglas de negocio (RN)'), tile('ac', 'Criterios de aceptación (CA)'), tile('sinimpl', 'Lo que no hace')];
  if (tablas.length) tiles.push(tile('md-tablas', 'Tablas del modelo', 'md-tablas-breakdown'), tile('md-relaciones', 'Relaciones (FK)'));
  if (arquitectura) tiles.push(`<div class="stat-tile"><span class="stat-num" data-stat-count="details.arq-mod">0</span><span class="stat-lbl">Módulos de código</span><span class="stat-sub">con diagrama de arquitectura</span></div>`);
  if (arquitectura && pat && pat.total) tiles.push(`<div class="stat-tile"><span class="stat-num" data-stat-count="details.pat">0</span><span class="stat-lbl">Patrones de arquitectura y diseño</span><span class="stat-sub">con evidencia en el código</span></div>`);
  const modCards = caps.map(c => { const x = CM[c.id] || (c.capacidades.length === 1 ? CM[c.capacidades[0].id] : null) || {}; return `<div class="mod-card" data-mc-target="${c.key}" tabindex="0" role="link"><h4>${esc(PAGES[c.key].label)}</h4><p class="mod-desc">${x.sintesis ? mdLinea(x.sintesis) : esc(U.recortar(textoPlano(c.descripcion || c.proposito), 170))}</p><p class="mod-counts"></p></div>`; }).join('');
  const heat = caps.map(c => `<div class="heat-row" data-heat-target="${c.key}" tabindex="0" role="link"><span class="heat-label">${esc(PAGES[c.key].label)}</span><span class="heat-track"><span class="heat-cell" data-heat-value="0"></span></span><span class="heat-value">0</span></div>`).join('');
  secciones.unshift(`<section class="page" data-page="dashboard" id="page-dashboard"><h2>Resumen ejecutivo</h2>${banda}${D0.intro ? '<p class="page-lead">' + mdLinea(D0.intro) + '</p>' : ''}${SEC[1] ? '<div class="exec-purpose prod-resumen">' + sec(1, { sinTitulo: true }) + '</div>' : ''}<div class="stat-grid">${tiles.join('')}</div>` +
    (caps.length ? `<h3>Módulos</h3><div class="mod-grid">${modCards}</div><h3>Funcionalidades por módulo</h3><div class="heat-list">${heat}</div>` : '') + repo + (SEC[2] ? '<div class="prod-ficha">' + sec(2) + '</div>' : '') + '</section>');

  const L = logo();
  const IC = ICONOS.asignar(caps.map(c => ({ id: c.id, nombre: PAGES[c.key].label })), AJ); IC.avisos.forEach(x => avisos.push(x));
  const I2 = Object.assign({}, I, IC.extra); const icDe = {}; for (const c of caps) icDe[c.key] = IC.asignados[c.id].icono;
  const navLink = (k, ic) => `<a class="nav-link" data-page-link="${k}" href="#${k}">${icono(I2, ic || icDe[k] || PAGES[k].icon || 'modulo', 'nav-icon')}<span>${esc(PAGES[k].label)}</span></a>`;
  const grupo = (titulo, ic, keys) => (keys.length ? `<details class="nav-group" open><summary>${icono(I2, ic, 'group-icon')}<span class="group-title">${esc(titulo)}</span><span class="submenu-caret">&#9656;</span></summary><div class="side-submenu">${keys.map(k => navLink(k)).join('')}</div></details>` : '');
  const trans = ['arquitectura', 'diagramas', 'usuarios-roles', 'integraciones', 'infraestructura', 'operacion', 'otros-modelo-datos'].filter(k => PAGES[k]);
  const soporte = ['catalogo', 'guia-soporte', 'siglas'].filter(k => PAGES[k]);
  // Transversal antes que Módulos: la vista del sistema completo antes que el detalle.
  const nav = navLink('dashboard', 'panel') + grupo('Transversal', 'nodos', trans) + grupo('Módulos', 'capas', caps.map(c => c.key)) + grupo('Soporte', 'mensaje', soporte) + grupo('Cierre', 'check', ['conclusiones']);
  const orig = {}; for (const x of Object.values(IC.asignados)) orig[x.origen] = (orig[x.origen] || 0) + 1;
  console.log('Íconos de módulos: ' + Object.entries(orig).map(([k, v]) => v + ' por ' + k).join(', ') + (orig.monograma ? ' (hay monogramas: amplía assets/iconos.json)' : ''));
  const CX = {}; if (a) for (const m of a.modulos) CX[m.id] = m.dominio;
  const css = U.leer(path.join(U.ASSETS, 'reporte.css')) + '\n' + U.leer(path.join(U.ASSETS, 'conexiones.css'));
  const js = U.leer(path.join(U.ASSETS, 'reporte.js')); const jsCx = U.leer(path.join(U.ASSETS, 'conexiones.js'));
  const hoy = new Date().toISOString().slice(0, 10);
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(proyecto)} — ${esc(subtitulo)}</title>
${FUENTES}
<style>
${css}
</style>
</head>
<body>
<div class="app-shell">
<aside class="sidebar" id="sidebar" aria-label="Navegación del reporte">
<a class="brand" href="#dashboard" data-page-link-brand="dashboard"><span class="brand-mark"><img class="brand-logo" src="${L.uri}" alt="Logo corporativo" data-logo="${L.archivo}"></span><span class="brand-text"><strong>${esc(proyecto)}</strong><span>${esc(subtitulo)}</span></span></a>
<p class="marca-org" data-testid="reporte-organizacion">${esc(ORGANIZACION)}</p>
<p class="uso-interno" data-testid="reporte-clasificacion">Uso interno</p>
<nav class="side-nav">${nav}</nav>
</aside>
<div class="sidebar-overlay" id="sidebar-overlay"></div>
<div class="main-area">
<header class="topbar"><button type="button" class="hamburger" id="hamburger" aria-label="Mostrar u ocultar el menú" data-testid="reporte-menu">${icono(I, 'menu', '')}</button><div class="search-box"><input id="search-input" type="search" placeholder="Buscar módulo, PAN, IND, RN, tabla…" aria-label="Buscar en el reporte" autocomplete="off" data-testid="reporte-buscar"><div class="search-results" id="search-results" role="listbox"></div></div><div class="topbar-actions"><span class="uso-interno-tag">Uso interno</span> Generado el ${hoy}</div></header>
<div class="breadcrumb-bar" id="breadcrumb-bar"></div>
<main class="wrap">
${secciones.join('\n')}
</main>
<footer class="pie">Uso interno · Fecha de generación: ${hoy}${f.git && f.git.commit ? ' · commit <code>' + esc(f.git.commit.hash) + '</code>' : ''}${f.git && f.git.rama ? ' · rama <code>' + esc(f.git.rama) + '</code>' : ''} · Fuentes: especificación funcional (${esc(s.fuente || 'especificaciones/especificaciones.json')}), código, documentación y git del repositorio${PR.existe ? ', y ' + esc(path.basename(PR.ruta)) : ''}.</footer>
</div>
</div>
<div class="dm-overlay" id="dm-overlay" role="dialog" aria-modal="true" aria-labelledby="dm-title"><div class="dm-dialog"><div class="dm-head"><h4 id="dm-title">Diagrama</h4><button type="button" id="dm-out" aria-label="Alejar">−</button><span class="dm-zoom" id="dm-zoom">100%</span><button type="button" id="dm-in" aria-label="Acercar">+</button><button type="button" id="dm-reset">Ajustar</button><button type="button" id="dm-close" aria-label="Cerrar">✕</button></div><div class="dm-body" id="dm-body"><div class="dm-canvas" id="dm-canvas"></div></div></div></div>
${MERMAID}
<script>window.__PAGES=${JSON.stringify(PAGES).replace(/</g, '\\u003c')};window.__CX={blocks:${JSON.stringify(CX).replace(/</g, '\\u003c')}};</script>
<script>
${js}
</script>
<script>
${jsCx}
</script>
</body>
</html>`;
  const destino = o.html ? path.resolve(o.html) : path.join(salida, 'PRODUCT.html');
  U.escribir(destino, html);
  const raiz = o.repo ? path.resolve(o.repo) : (f.raizRepo || null); const copias = [];
  for (const c2 of ((AJ.salida || {}).copias || [])) {
    if (!raiz) { avisos.push('ajustes.salida.copias sin raíz del proyecto: vuelve a correr extraer.js'); break; }
    const dst = path.resolve(raiz, c2); const r2 = path.relative(raiz, dst); if (!r2 || r2.startsWith('..') || path.isAbsolute(r2)) { avisos.push('Copia fuera del proyecto ignorada: ' + c2); continue; }
    U.escribir(dst, html); copias.push(dst);
  }
  const secretos = (html.match(/(Password|Pwd|User Id|AccountKey|SharedAccessSignature|client_secret)\s*=\s*[^;"'<\s]{3,}/gi) || []);
  if (secretos.length) avisos.push('POSIBLE SECRETO en el HTML (' + secretos.length + '): revisa y quítalo antes de compartir.');
  avisos.push(...ctxMd.avisos);
  const info = { html: destino, copias, bytes: Buffer.byteLength(html), logo: L, paginas: Object.keys(PAGES).length, modulos: caps.length,
    areas: caps.map(c => ({ id: c.id, nombre: PAGES[c.key].label, capacidades: c.capacidades.map(k => k.id), funcs: c.funcs.length })),
    producto: { md: PR.existe ? PR.ruta : null, secciones: Object.keys(SEC).map(Number), mer: ctxMd.mer }, automatico: auto, avisos };
  U.escribirJson(path.join(D, 'armado.json'), info);
  console.log('Informe: ' + destino + ' (' + (info.bytes / 1048576).toFixed(2) + ' MB, ' + info.paginas + ' páginas, ' + caps.length + ' módulos de negocio, logo ' + L.version + ')' + (copias.length ? ' · copias: ' + copias.length : ''));
  console.log('PRODUCT.md: ' + (PR.existe ? Object.keys(SEC).length + ' de 11 secciones' + (ctxMd.mer ? ', ' + ctxMd.mer + ' diagramas MER' : '') : 'no existe'));
  if (auto.modulos.length) console.log('Texto automático (desde la especificación) en ' + auto.modulos.length + ' módulos: redacta su contenido en contenido.json → modulos.<id>. Lista en datos/armado.json');
  if (auto.paginas.length) console.log('Páginas con contenido automático: ' + auto.paginas.join(', '));
  for (const v of [...new Set(avisos)].slice(0, 12)) U.aviso(v);
  return info;
}

function esqueleto(o) {
  const salida = path.resolve(o.salida || 'Recursos/Documentacion/Producto'); const p = path.join(salida, 'contenido.json');
  if (U.existe(p)) { console.log('Ya existe ' + p + ' (no se sobrescribe).'); return; }
  const s = U.leerJson(path.join(salida, 'datos', 'specs.json'), null); if (!s) U.salir('Corre antes extraer.js para conocer los módulos.');
  const ej = U.leerJson(path.join(U.ASSETS, 'contenido.ejemplo.json'), {});
  const C = { proyecto: { nombre: '', subtitulo: 'Reporte ejecutivo' }, dashboard: { intro: '' }, modulos: {}, paginas: {}, diagramas: [], arquitectura: {} };
  const AJ = U.leerJson(path.join(salida, 'ajustes.json'), {}); const AR = AREAS.calcular(s, AJ);
  for (const ar of AR.areas) C.modulos[ar.id] = { nombre: ar.nombre, _capacidades: ar.capacidades, sintesis: '', proposito: '', actores: [], requerimientos: [], dependencias: '', flujo: { mermaid: '' }, notas: [] };
  C._formato = 'Ver references/contenido-json.md. Ejemplo completo en assets/contenido.ejemplo.json. Campo vacío = texto automático desde el spec.';
  if (ej && ej.paginas) C._ejemplo_paginas = Object.keys(ej.paginas);
  U.escribirJson(p, C); console.log('Esqueleto: ' + p + ' (' + AR.areas.length + ' módulos de negocio para completar)');
}

if (require.main === module) {
  const o = U.argumentos({ salida: { ayuda: 'carpeta de salida usada en extraer.js', def: 'Recursos/Documentacion/Producto' }, contenido: { ayuda: 'textos de negocio (por defecto <salida>/contenido.json)' }, producto: { ayuda: 'PRODUCT.md (por defecto <salida>/PRODUCT.md)' }, html: { ayuda: 'ruta del HTML (por defecto <salida>/PRODUCT.html)' }, repo: { ayuda: 'raíz del proyecto (para ajustes.salida.copias; por defecto la que registró extraer.js)' }, ajustes: { ayuda: 'archivo de ajustes (por defecto <salida>/ajustes.json)' }, esqueleto: { ayuda: 'escribe contenido.json vacío con la lista de módulos y termina', bandera: true } }, AYUDA);
  if (o.esqueleto) esqueleto(o); else armar(o);
}
module.exports = { armar, esqueleto };
