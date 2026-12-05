'use strict';
// Markdown de PRODUCT.md que se entiende: encabezados (### … {#id}), párrafos, listas anidadas por sangría, tablas GFM, alertas
// de GitHub (> [!NOTE|TIP|IMPORTANT|WARNING|CAUTION]), código, ```mermaid (erDiagram con _mer.js), <details id>/<summary>; en línea
// **negrita**, *cursiva*, `código`, [enlace](#ancla|https://…), <span class>, <br>, <kbd>, <sup>, <sub>. Otra etiqueta HTML se escapa.
const path = require('path');
const U = require('./_comun');
const MER = require('./_mer');

// Debe coincidir con references/estructura-informe.md.
const SECCIONES = {
  1: { id: 's1-resumen', titulo: 'Resumen ejecutivo', pagina: 'dashboard' },
  2: { id: 's2-ficha', titulo: 'Ficha técnica y trazabilidad', pagina: 'dashboard' },
  3: { id: 's3-roles', titulo: 'Roles de seguridad', pagina: 'usuarios-roles' },
  4: { id: 's4-matriz-acceso', titulo: 'Matriz de acceso por menú y pantalla', pagina: 'usuarios-roles' },
  5: { id: 's5-reglas', titulo: 'Reglas generales de autorización', pagina: 'usuarios-roles' },
  6: { id: 's6-catalogo', titulo: 'Catálogo de pantallas y procesos', pagina: 'catalogo' },
  7: { id: 's7-guia-soporte', titulo: 'Guía rápida para Soporte', pagina: 'guia-soporte' },
  8: { id: 's8-diccionario', titulo: 'Diccionario de siglas y abreviaturas', pagina: 'siglas' },
  9: { id: 's9-ambientes', titulo: 'Acceso a ambientes y puesta en marcha', pagina: 'infraestructura' },
  10: { id: 's10-mer', titulo: 'Modelo entidad-relación', pagina: 'otros-modelo-datos' },
  11: { id: 's11-apis', titulo: 'Matriz de APIs del backend', pagina: 'integraciones' },
};

function leer(ruta) {
  const r = { existe: false, ruta, secciones: {}, avisos: [] };
  const md = U.leer(ruta); if (!md) return r;
  r.existe = true;
  const bloques = [...md.matchAll(/<!--\s*(AUTO|CURADO):INICIO\s+([\w-]+)\s*-->([\s\S]*?)<!--\s*\1:FIN\s+\2\s*-->/g)];
  const add = (n, tipo, cuerpo) => {
    const def = SECCIONES[n]; if (!def) { r.avisos.push('PRODUCT.md: sección ' + n + ' desconocida (son 11)'); return; }
    const m = cuerpo.match(/^\s*##\s+(?:\d+\.\s*)?(.+?)\s*$/m);
    const titulo = m ? m[1].replace(/\s+—\s+`?CURADO`?$/i, '').trim() : def.titulo;
    const resto = m ? cuerpo.slice(0, m.index) + cuerpo.slice(m.index + m[0].length) : cuerpo;
    r.secciones[n] = { n, id: def.id, tipo, titulo, md: resto.trim(), pagina: def.pagina };
  };
  if (bloques.length) for (const b of bloques) { const n = parseInt((b[2].match(/^s(\d+)/) || [])[1], 10); if (n) add(n, b[1], b[3]); else r.avisos.push('PRODUCT.md: bloque ' + b[2] + ' sin número de sección (s1…s11)'); }
  else {
    const partes = md.split(/^(?=##\s+\d+\.\s)/m);
    for (const p of partes) { const m = p.match(/^##\s+(\d+)\./); if (m) add(parseInt(m[1], 10), 'AUTO', p); }
    if (Object.keys(r.secciones).length) r.avisos.push('PRODUCT.md sin marcadores AUTO/CURADO: la regeneración no podrá preservar lo curado');
  }
  const faltan = Object.keys(SECCIONES).filter(n => !r.secciones[n]);
  if (faltan.length) r.avisos.push('PRODUCT.md: faltan las secciones ' + faltan.join(', '));
  return r;
}

const COLORES = new Map();
const colorDe = n => { const k = String(n).trim().toLowerCase(); if (!COLORES.has(k)) COLORES.set(k, COLORES.size % 8 + 1); return COLORES.get(k); };
const pillHtml = n => '<span class="pill pill-rol-' + colorDe(n) + '">' + U.esc(String(n).trim()) + '</span>';

const ALERTA = { NOTE: 'notice-box', TIP: 'notice-box', IMPORTANT: 'alert-box', WARNING: 'warn-box', CAUTION: 'risk-callout' };
function enLinea(t) {
  const guardados = [];
  const guardar = h => '\u0000' + (guardados.push(h) - 1) + '\u0000';
  let s = String(t == null ? '' : t)
    .replace(/`([^`]+)`/g, (_, c) => guardar('<code>' + U.esc(c) + '</code>'))
    .replace(/<span class="pill">([^<]+)<\/span>/g, (_, n) => guardar(pillHtml(n)))
    .replace(/<span class="([\w -]+)">/g, (_, c) => guardar('<span class="' + U.esc(c) + '">')).replace(/<\/span>/g, () => guardar('</span>'))
    .replace(/<br\s*\/?>/g, () => guardar('<br>')).replace(/<(\/?)(kbd|sup|sub)>/g, (_, b, tg) => guardar('<' + b + tg + '>'));
  s = U.esc(s)
    .replace(/\[([^\]]+)\]\((#[\w.:-]+|https?:\/\/[^\s)]+)\)/g, (_, txt, href) => '<a href="' + href + '"' + (href[0] === '#' ? '' : ' target="_blank" rel="noopener"') + '>' + txt + '</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(>])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => guardados[+i]);
}

const celdas = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, '|'));
const esSeparador = l => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
const SI = /^(✓|✔|✅)$/, NO = /^(—|-|✗|✘|❌)$/;

function tabla(filas) {
  const cab = celdas(filas[0]); const cuerpo = filas.slice(2).map(celdas);
  const matriz = cab.map((_, i) => cuerpo.length > 0 && cuerpo.every(r => !r[i] || SI.test(r[i]) || NO.test(r[i])) && cuerpo.some(r => SI.test(r[i] || '')));
  let td = (c, i) => (matriz[i] ? (SI.test(c) ? '<td class="center ok">' + U.esc(c) + '<span class="sr-only">Sí</span></td>' : '<td class="center no">' + U.esc(c || '—') + '<span class="sr-only">No</span></td>') : '<td>' + enLinea(c) + '</td>');
  // Primera celda vacía: la fila sigue el grupo de la anterior (el menú en la matriz de acceso).
  const span = cuerpo.map(() => 1); let ini = -1;
  if (cuerpo.length > 1 && cuerpo.some(r => !(r[0] || '').trim())) cuerpo.forEach((r, k) => { if ((r[0] || '').trim() || ini < 0) ini = k; else { span[ini]++; span[k] = 0; } });
  const ID = /^(#?\d{4,8}|pendiente|N\/A\b.*)$/i; const colId = cab.map(c => /^(id|ado|work item)$/i.test(String(c).trim()));
  const colPill = cab.map(c => /^(rol|roles|actor|actores|ambiente)\b/i.test(U.textoPlano(c)) && !/t[eé]cnico|claim/i.test(c));
  const colPant = cab.map(c => /^pantalla$/i.test(U.textoPlano(c)));
  const tdBase = td;
  td = (c, i) => (colPill[i] && c && !/<span/.test(c) ? '<td>' + c.split(/\s*[\/,]\s*/).filter(Boolean).map(pillHtml).join(' ') + '</td>' : colPant[i] ? '<td class="pantalla-celda">' + enLinea(c) + '</td>' : tdBase(c, i));
  const celda = (c, i) => (colId[i] && ID.test(c) ? '<td class="id-cell">' + (/^#?\d/.test(c) ? '<strong>' + U.esc(c.replace(/^#/, '')) + '</strong>' : '<span class="wid-badge pendiente">' + U.esc(c) + '</span>') + '</td>' : td(c, i));
  const leyenda = matriz.some(Boolean) ? '<p class="matriz-leyenda">' + cab.filter((_, i) => matriz[i]).map(c => pillHtml(U.textoPlano(c))).join(' ') + '</p>' : '';
  return leyenda + '<div class="table-scroll tabla-scroll"><table' + (leyenda ? ' class="matriz-acceso' + (matriz.filter(Boolean).length > 6 ? ' matriz-ancha' : '') + '"' : '') + '><thead><tr>' + cab.map((c, i) => '<th scope="col"' + (matriz[i] ? ' class="center"' : '') + '>' + enLinea(c) + '</th>').join('') + '</tr></thead><tbody>' +
    cuerpo.map((r, k) => '<tr>' + cab.map((_, i) => (i === 0 && span[k] === 0 ? '' : i === 0 && span[k] > 1 ? celda(r[0] || '', 0).replace('<td', '<td rowspan="' + span[k] + '" class="grupo-celda"') : celda(r[i] || '', i))).join('') + '</tr>').join('') + '</tbody></table></div>';
}

function lista(lineas) {
  let i = 0;
  const nivel = base => {
    const ord = lineas[i].ord; let h = '';
    while (i < lineas.length && lineas[i].sangria >= base) {
      if (lineas[i].sangria > base) { h = h.replace(/<\/li>$/, '') + nivel(lineas[i].sangria) + '</li>'; continue; }
      h += '<li>' + enLinea(lineas[i].texto) + '</li>'; i++;
    }
    return '<' + (ord ? 'ol' : 'ul') + ' class="compact">' + h + '</' + (ord ? 'ol' : 'ul') + '>';
  };
  return nivel(lineas[0].sangria);
}

// ctx.mer se comparte entre secciones para que los ids de los MER no se repitan.
function renderizar(md, ctx) {
  const L = String(md || '').replace(/\r\n?/g, '\n').split('\n'); const out = []; let i = 0;
  ctx = ctx || { mer: 0, avisos: [] };
  while (i < L.length) {
    const l = L[i];
    if (!l.trim() || /^\s*<!--.*-->\s*$/.test(l)) { i++; continue; }
    const fence = l.match(/^\s*```\s*([\w-]*)/);
    if (fence) {
      const lang = fence[1].toLowerCase(); const cod = []; i++;
      while (i < L.length && !/^\s*```\s*$/.test(L[i])) cod.push(L[i++]); i++;
      const codigo = cod.join('\n');
      if (lang === 'mermaid' && /^\s*erDiagram\b/m.test(codigo)) {
        ctx.mer++;
        try { const d = MER.dibujar(codigo, ctx.mer); out.push('<div class="diagram-block mer-block" id="mer-' + ctx.mer + '"><div class="svg-diagram">' + d.svg + '</div><p class="diagram-source">' + d.entidades + ' entidades y ' + d.relaciones + ' relaciones (claves PK, FK y UK).</p></div>'); if (d.entidades > 16) ctx.avisos.push('MER ' + ctx.mer + ': ' + d.entidades + ' entidades; conviene un diagrama por capability'); }
        catch (e) { ctx.avisos.push('MER ' + ctx.mer + ' no se pudo dibujar: ' + e.message); out.push('<pre class="code-block"><code>' + U.esc(codigo) + '</code></pre>'); }
      } else if (lang === 'mermaid') out.push('<div class="diagram-block"><pre class="mermaid">' + U.esc(codigo) + '</pre></div>');
      else out.push('<pre class="code-block"><code>' + U.esc(codigo) + '</code></pre>');
      continue;
    }
    const h = l.match(/^\s*(#{1,6})\s+(.+?)\s*(?:\{#([\w.:-]+)\})?\s*$/);
    if (h) { const tit = h[2].replace(/^\d+(?:\.\d+)*\.?\s+/, ''); const nv = Math.min(6, Math.max(3, h[1].length + (h[1].length === 2 ? 1 : 0))); out.push('<h' + nv + ' id="' + U.esc(h[3] || U.slug(tit)) + '">' + enLinea(tit) + '</h' + nv + '>'); i++; continue; }
    const det = l.match(/^\s*<details(?:\s+id="([\w.:-]+)")?(\s+open)?\s*>\s*$/);
    if (det) { out.push('<details class="prod-det"' + (det[1] ? ' id="' + U.esc(det[1]) + '"' : '') + (det[2] ? ' open' : '') + '>'); i++; continue; }
    const sum = l.match(/^\s*<summary>(.*?)<\/summary>\s*$/);
    if (sum) { out.push('<summary>' + enLinea(sum[1]) + '</summary>'); i++; continue; }
    if (/^\s*<\/details>\s*$/.test(l)) { out.push('</details>'); i++; continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(l)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(l)) {
      const q = []; while (i < L.length && /^\s*>/.test(L[i])) q.push(L[i++].replace(/^\s*>\s?/, ''));
      const al = (q[0] || '').match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i);
      if (al) q[0] = al[2];
      out.push('<div class="' + (al ? ALERTA[al[1].toUpperCase()] : 'notice-box') + '">' + renderizar(q.join('\n'), ctx) + '</div>');
      continue;
    }
    if (/^\s*\|/.test(l) && i + 1 < L.length && esSeparador(L[i + 1])) {
      const f = []; while (i < L.length && /^\s*\|/.test(L[i])) f.push(L[i++]);
      out.push(tabla(f)); continue;
    }
    const li = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
    if (li.test(l)) {
      const items = [];
      while (i < L.length && (li.test(L[i]) || (/^\s{2,}\S/.test(L[i]) && items.length))) {
        const m = L[i].match(li);
        if (m) items.push({ sangria: m[1].replace(/\t/g, '  ').length, ord: /\d/.test(m[2]), texto: m[3] });
        else items[items.length - 1].texto += ' ' + L[i].trim();
        i++;
      }
      out.push(lista(items)); continue;
    }
    const p = []; while (i < L.length && L[i].trim() && !/^\s*(#{1,6}\s|```|>|\||<\/?details|<summary|[-*+]\s|\d+[.)]\s)/.test(L[i])) p.push(L[i++].trim());
    if (!p.length) { out.push('<p>' + enLinea(l.trim()) + '</p>'); i++; continue; }
    out.push('<p>' + enLinea(p.join(' ')) + '</p>');
  }
  return out.join('\n');
}

function seccionHtml(sec, ctx, opt = {}) {
  if (!sec) return '';
  const cuerpo = renderizar(sec.md, ctx);
  return '<div class="prod-seccion" id="' + U.esc(sec.id) + '" data-seccion="' + sec.n + '" data-search="' + U.esc(sec.titulo.toLowerCase()) + '">' +
    (opt.sinTitulo ? '' : '<h3>' + U.esc(sec.titulo) + (sec.tipo === 'CURADO' ? ' <span class="badge badge-curado" title="Contenido curado por el equipo: se conserva al regenerar">Curado</span>' : '') + '</h3>') + cuerpo + '</div>';
}

module.exports = { colorDe, pillHtml, SECCIONES, leer, renderizar, seccionHtml, enLinea, ruta: (salida, nombre) => path.join(salida, nombre || 'PRODUCT.md') };
