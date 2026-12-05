(function () {
  'use strict';
  var PAGES = window.__PAGES || {};
  var SEARCH_INDEX = [];
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  var CARDS = '.func-card,.rn-card,.lim-card,.ent-card,.info-card';

  if (window.mermaid) { try { window.mermaid.initialize({ startOnLoad: false, theme: 'default', securityLevel: 'strict', fontFamily: "'Titillium Web', sans-serif", flowchart: { htmlLabels: true } }); } catch (e) { } }
  function renderMermaidIn(container) {
    if (!window.mermaid || !container || !container.querySelectorAll) return Promise.resolve();
    var nodes = $$('pre.mermaid:not([data-rendered])', container); if (!nodes.length) return Promise.resolve();
    nodes.forEach(function (n) { n.setAttribute('data-rendered', '1'); });
    try { var r = window.mermaid.run({ nodes: nodes }); return r && r.catch ? r.catch(function () { }) : Promise.resolve(); } catch (e) { return Promise.resolve(); }
  }

  function renderBreadcrumb(key) {
    var bc = $('#breadcrumb-bar'); if (!bc) return; var p = PAGES[key] || { label: key, group: '' };
    bc.innerHTML = '<a href="#dashboard">Inicio</a>' + (p.group ? ' / ' + esc(p.group) : '') + ' / <b>' + esc(p.label) + '</b>';
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function navigateTo(key, sinScroll) {
    var target = document.getElementById('page-' + key); if (!target) { key = 'dashboard'; target = document.getElementById('page-dashboard'); }
    if (!target) return;
    $$('.page.active').forEach(function (p) { p.classList.remove('active'); });
    target.classList.add('active');
    $$('a.nav-link[data-page-link]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-page-link') === key); if (a.getAttribute('data-page-link') === key) { var d = a.closest('details'); if (d) d.open = true; } });
    $$('details.nav-group').forEach(function (g) { g.classList.toggle('has-active', !!g.querySelector('a.nav-link.active')); });
    renderBreadcrumb(key); renderMermaidIn(target);
    if (!sinScroll) window.scrollTo(0, 0);
    try { history.replaceState(null, '', '#' + key); } catch (e) { }
    document.body.classList.remove('sidebar-open');
  }
  function paginaDe(el) { var p = el && el.closest('.page'); return p ? p.getAttribute('data-page') : null; }

  function autoTabify() {
    $$('article.modulo').forEach(function (art, ai) {
      var grupos = $$(':scope > .tab-group', art).filter(function (g) { return g.children.length > 1; }); if (!grupos.length) return;
      var barra = document.createElement('div'); barra.className = 'tab-bar'; barra.setAttribute('role', 'tablist'); art.insertBefore(barra, art.firstChild);
      grupos.forEach(function (g, i) {
        var h = g.firstElementChild; var b = document.createElement('button'); b.type = 'button'; b.className = 'tab-btn' + (i === 0 ? ' active' : ''); b.textContent = h ? h.textContent : 'Grupo';
        b.setAttribute('role', 'tab'); b.setAttribute('data-testid', 'reporte-tab-' + ai + '-' + i); if (h) h.classList.add('tab-title');
        g.classList.add('tab-panel'); g.hidden = i !== 0; barra.appendChild(b);
        b.addEventListener('click', function () { activarTab(art, i); });
      });
    });
  }
  function activarTab(art, i) {
    $$(':scope > .tab-bar .tab-btn', art).forEach(function (b, j) { b.classList.toggle('active', j === i); });
    $$(':scope > .tab-group.tab-panel', art).forEach(function (g, j) { g.hidden = j !== i; if (j === i) renderMermaidIn(g); });
  }

  function showModuleView(pageKey, vista) {
    var page = document.getElementById('page-' + pageKey); if (!page) return;
    $$('.mv-btn', page).forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === vista); b.setAttribute('aria-pressed', b.getAttribute('data-view') === vista ? 'true' : 'false'); });
    $$('.module-view', page).forEach(function (v) { var on = v.getAttribute('data-view-panel') === vista; v.hidden = !on; if (on) renderMermaidIn(v); });
  }
  function setupModuleViews() {
    $$('.mv-btn').forEach(function (b) { b.addEventListener('click', function () { showModuleView(b.getAttribute('data-view-target'), b.getAttribute('data-view')); }); });
  }

  function revealAndScrollTo(id) {
    var el = document.getElementById(id); if (!el) return false;
    var pk = el.classList.contains('page') ? el.getAttribute('data-page') : paginaDe(el); if (pk) navigateTo(pk, true);
    var vista = el.closest('.module-view'); if (vista && pk) showModuleView(pk, vista.getAttribute('data-view-panel'));
    var tg = el.closest('.tab-group.tab-panel'); if (tg) { var art = tg.parentElement; activarTab(art, $$(':scope > .tab-group.tab-panel', art).indexOf(tg)); }
    var det = el.closest('details'); while (det) { det.open = true; det = det.parentElement && det.parentElement.closest('details'); }
    if (el.matches && el.matches('details')) el.open = true;
    if (el.matches && el.matches(CARDS)) el.classList.add('open');
    renderMermaidIn(el);
    setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 30);
    return true;
  }

  function tipoDe(el) { var c = el.classList; return c.contains('func-card') ? 'SECCIÓN' : c.contains('rn-card') ? 'RN' : c.contains('lim-card') ? 'LIM' : c.contains('ent-card') ? 'TABLA' : c.contains('arq-mod') || c.contains('pat') ? 'ARQ' : 'INFO'; }
  function buildSearchIndex() {
    var idx = [];
    Object.keys(PAGES).forEach(function (k) { idx.push({ t: 'PÁGINA', label: PAGES[k].label, txt: (PAGES[k].label + ' ' + (PAGES[k].group || '')).toLowerCase(), id: 'page-' + k }); });
    $$('.prod-seccion[id]').forEach(function (c) { var h = c.querySelector('h3'); var pg = paginaDe(c); idx.push({ t: 'SOPORTE', label: h ? h.textContent.trim() : (PAGES[pg] || {}).label || c.id, txt: ((h ? h.textContent : '') + ' ' + (c.getAttribute('data-search') || '')).toLowerCase(), id: c.id, pg: (PAGES[pg] || {}).label }); });
    $$('.prod-seccion h3[id], .prod-seccion h4[id], .prod-seccion h5[id]').forEach(function (h) { var pg = paginaDe(h); idx.push({ t: 'SECCIÓN', label: h.textContent.trim(), txt: h.textContent.toLowerCase(), id: h.id, pg: (PAGES[pg] || {}).label }); });
    $$('.prod-seccion details.prod-det:not([id]) > summary').forEach(function (s, i) { var d = s.parentElement; if (!d.id) d.id = 'prod-det-' + i; idx.push({ t: 'PANTALLA', label: (s.firstChild && s.firstChild.textContent || s.textContent).trim(), txt: s.textContent.toLowerCase(), id: d.id, pg: (PAGES[paginaDe(d)] || {}).label }); });
    $$('details.prod-det[id^="api-"]').forEach(function (c) { var h = c.querySelector('summary'); if (!h) return; idx.push({ t: 'API', label: h.textContent.trim(), txt: h.textContent.toLowerCase(), id: c.id }); });
    $$('tr.rn-row[id],tr.ind-row[id],tr.lim-row[id]').forEach(function (r) { var c = r.cells; idx.push({ t: r.classList.contains('rn-row') ? 'RN' : r.classList.contains('ind-row') ? 'IND' : 'LÍMITE', label: (c[0] ? c[0].textContent : r.id) + ' — ' + (c[1] ? c[1].textContent : ''), txt: (r.getAttribute('data-search') || r.textContent).toLowerCase(), id: r.id, pg: (PAGES[paginaDe(r)] || {}).label }); });
    $$(CARDS + ',details.arq-mod,details.pat').forEach(function (c) { if (!c.id) return; var h = c.querySelector('h4,summary'); if (!h) return; idx.push({ t: tipoDe(c), label: h.textContent.trim(), txt: (h.textContent + ' ' + (c.getAttribute('data-search') || '')).toLowerCase(), id: c.id, pg: PAGES[paginaDe(c)] ? PAGES[paginaDe(c)].label : '' }); });
    $$('.prod-seccion table tbody tr').forEach(function (r, i) { var c = r.cells; if (!c || !c.length) return; var dest = r.id || (r.closest('details[id]') || {}).id || (function () { var s = r.closest('.prod-seccion'); var h = null; if (s) $$('h3[id],h4[id],h5[id]', s).forEach(function (x) { if (x.compareDocumentPosition(r) & 4) h = x; }); return h ? h.id : (s || {}).id; })(); if (!dest) return; idx.push({ t: 'DATO', label: (c[0].textContent + (c[1] ? ' — ' + c[1].textContent : '')).trim().slice(0, 90), txt: r.textContent.toLowerCase(), id: dest, pg: (PAGES[paginaDe(r)] || {}).label }); });
    return idx;
  }
  function renderSearchResults(q) {
    var box = $('#search-results'); if (!box) return; q = (q || '').trim().toLowerCase();
    if (!q) { box.classList.remove('open'); box.innerHTML = ''; return; }
    var res = SEARCH_INDEX.filter(function (r) { return r.txt.indexOf(q) >= 0; }).slice(0, 20);
    box.innerHTML = res.length ? res.map(function (r) { return '<a href="#' + esc(r.id) + '" data-sr="' + esc(r.id) + '"><span class="sr-type">' + esc(r.t) + '</span> ' + esc(r.label) + (r.pg ? ' <small>· ' + esc(r.pg) + '</small>' : '') + '</a>'; }).join('') : '<div class="sr-empty">Sin resultados para «' + esc(q) + '».</div>';
    box.classList.add('open');
  }

  function countAcceptanceCriteria(scope) {
    var n = 0; $$('.field-label', scope).forEach(function (l) { if (l.textContent.trim() === 'Posibles criterios de aceptación') { var s = l.nextElementSibling; if (s) n += s.querySelectorAll('li').length; } }); return n;
  }
  function setStat(k, v) { $$('[data-stat="' + k + '"]').forEach(function (e) { e.textContent = v; }); }
  function pintarBarraCalor(celda, valor, maximo) { var pct = maximo > 0 ? Math.round((valor / maximo) * 100) : 0; celda.style.width = pct + '%'; celda.style.background = valor > 0 ? 'var(--s1-blue)' : 'transparent'; }
  function computeDashboardStats() {
    var mods = $$('.page[data-page^="modulo-"]');
    var q = function (sel) { var n = 0; mods.forEach(function (m) { n += m.querySelectorAll(sel).length; }); return n; };
    setStat('modulos', mods.length); setStat('func', q('.func-card')); setStat('rn', q('.rn-card,tr.rn-row')); setStat('ind', q('tr.ind-row')); setStat('sinimpl', q('.lim-card,tr.lim-row'));
    var ac = 0; mods.forEach(function (m) { ac += countAcceptanceCriteria(m); }); setStat('ac', ac);
    $$('[data-mc-target]').forEach(function (card) {
      var p = document.getElementById('page-' + card.getAttribute('data-mc-target')); if (!p) return; var c = card.querySelector('.mod-counts');
      if (c) c.textContent = p.querySelectorAll('.func-card').length + ' secciones · ' + p.querySelectorAll('.rn-card,tr.rn-row').length + ' RN · ' + p.querySelectorAll('tr.ind-row').length + ' IND · ' + p.querySelectorAll('.lim-card,tr.lim-row').length + ' límites';
    });
    var filas = $$('[data-heat-target]'); var vals = filas.map(function (r) { var p = document.getElementById('page-' + r.getAttribute('data-heat-target')); return p ? p.querySelectorAll('.func-card').length : 0; });
    var max = Math.max.apply(null, vals.concat([0]));
    filas.forEach(function (r, i) { var c = r.querySelector('.heat-cell'); if (c) { c.setAttribute('data-heat-value', vals[i]); pintarBarraCalor(c, vals[i], max); } var v = r.querySelector('.heat-value'); if (v) v.textContent = vals[i]; });
  }
  function computeModeloDatosStats() {
    var tab = $$('.ent-card .badge-tabla').length, vis = $$('.ent-card .badge-vista').length;
    setStat('md-tablas', tab + vis); setStat('md-tablas-breakdown', tab + ' tablas · ' + vis + ' vistas'); setStat('md-relaciones', $$('.ent-card li.fk-out').length); setStat('md-indices', $$('.ent-card li.idx-item').length); setStat('md-migraciones', $$('.mig-row').length);
    $$('[data-stat-count]').forEach(function (e) { e.textContent = document.querySelectorAll(e.getAttribute('data-stat-count')).length; });
  }
  function setupModeloDatosExplorer() {
    var input = $('#md-search'); var chips = $$('.domain-chip'); if (!input && !chips.length) return; var dom = '';
    function filtrar() {
      var q = (input ? input.value : '').trim().toLowerCase(); var n = 0;
      $$('#md-lista .ent-card').forEach(function (c) { var ok = (!q || (c.getAttribute('data-search') || '').indexOf(q) >= 0 || c.textContent.toLowerCase().indexOf(q) >= 0) && (!dom || c.getAttribute('data-domain') === dom); c.style.display = ok ? '' : 'none'; if (ok) n++; });
      var e = $('#md-empty'); if (e) e.style.display = n ? 'none' : 'block'; var ct = $('#md-count'); if (ct) ct.textContent = n;
    }
    if (input) input.addEventListener('input', filtrar);
    chips.forEach(function (ch) { ch.addEventListener('click', function () { dom = ch.classList.contains('active') ? '' : ch.getAttribute('data-domain'); chips.forEach(function (x) { x.classList.toggle('active', x === ch && !!dom); }); filtrar(); }); });
    filtrar();
  }

  var dm = { zoom: 1, x: 0, y: 0, w: 0, h: 0 };
  function ensureDiagramControls() {
    $$('pre.mermaid, .svg-diagram').forEach(function (el) {
      if (el.closest('.diagram-wrap') || el.closest('.dm-overlay')) return;
      var wrap = document.createElement('div'); wrap.className = 'diagram-wrap'; el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
      var tools = document.createElement('div'); tools.className = 'diagram-tools';
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn-ampliar'; btn.textContent = 'Ampliar'; btn.setAttribute('data-testid', 'reporte-ampliar-diagrama');
      tools.appendChild(btn); wrap.parentNode.insertBefore(tools, wrap);
      btn.addEventListener('click', function () {
        var abrir = function () {
          var svg = el.matches('pre.mermaid') ? el.querySelector('svg') : el.querySelector('svg'); if (!svg) return;
          var block = wrap.closest('.diagram-block,.exec-diagram'); var h = block ? block.querySelector('h4,h5') : null;
          openDiagramModal(svg, h ? h.textContent.trim() : 'Diagrama');
        };
        if (el.querySelector('svg')) { abrir(); return; }
        renderMermaidIn(el.parentElement || el).then(function () { setTimeout(abrir, 30); });
      });
    });
  }
  // Mermaid escribe el CSS de cada diagrama con selectores «#<id del svg> .node rect»: si el clon pierde el id, ninguna regla le
  // aplica. Los ids se renombran con un sufijo (el original sigue en la página) y se reescriben el CSS y cada url(#…) y href.
  var dmSeq = 0;
  function clonarSvg(svg) {
    var clon = svg.cloneNode(true); var suf = 'dm' + (++dmSeq); var raiz = svg.getAttribute('id') || '';
    var mapa = {}, ids = [];
    [clon].concat(Array.prototype.slice.call(clon.querySelectorAll('[id]'))).forEach(function (el) {
      var id = el.getAttribute('id'); if (!id) return;
      mapa[id] = el === clon ? suf : (raiz && id.indexOf(raiz) === 0 ? suf + id.slice(raiz.length) : id + '-' + suf); ids.push(id);
    });
    if (!ids.length) return clon;
    var rx = new RegExp('#(' + ids.sort(function (a, b) { return b.length - a.length; }).map(function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + ')(?![\\w-])', 'g');
    var sub = function (t) { return t.replace(rx, function (m, id) { return '#' + mapa[id]; }); };
    [clon].concat(Array.prototype.slice.call(clon.querySelectorAll('*'))).forEach(function (el) {
      if (el.tagName.toLowerCase() === 'style') el.textContent = sub(el.textContent);
      Array.prototype.slice.call(el.attributes).forEach(function (at) { if (at.name !== 'id' && at.value.indexOf('#') >= 0) { var v = sub(at.value); if (v !== at.value) at.value = v; } });
      var id = el.getAttribute('id'); if (id && mapa[id]) el.setAttribute('id', mapa[id]);
    });
    return clon;
  }
  function openDiagramModal(svg, titulo) {
    var ov = $('#dm-overlay'); var canvas = $('#dm-canvas'); if (!ov || !canvas) return;
    var clon = clonarSvg(svg); var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
    var w = vb.length === 4 && vb[2] ? vb[2] : svg.getBoundingClientRect().width, h = vb.length === 4 && vb[3] ? vb[3] : svg.getBoundingClientRect().height;
    clon.setAttribute('width', w); clon.setAttribute('height', h); clon.style.maxWidth = 'none'; clon.style.minWidth = '0'; clon.style.width = w + 'px'; clon.style.height = h + 'px';
    canvas.innerHTML = ''; canvas.appendChild(clon); $('#dm-title').textContent = titulo || 'Diagrama';
    ov.classList.add('open'); document.body.style.overflow = 'hidden'; dm.w = w; dm.h = h;
    if (window.__cxApply && clon.classList.contains('cx')) window.__cxApply(clon);
    var body = $('#dm-body'); var bw = body.clientWidth, bh = body.clientHeight;
    var fit = Math.min((bw - 60) / w, (bh - 60) / h, 1); dm.zoom = Math.max(fit, 0.6);
    dm.x = Math.max(20, (bw - w * dm.zoom) / 2); dm.y = Math.max(20, (bh - h * dm.zoom) / 2); applyDiagramTransform();
    var c = $('#dm-close'); if (c) c.focus();
  }
  function closeDiagramModal() { var ov = $('#dm-overlay'); if (!ov) return; ov.classList.remove('open'); document.body.style.overflow = ''; $('#dm-canvas').innerHTML = ''; }
  function applyDiagramTransform() { var c = $('#dm-canvas'); if (c) c.style.transform = 'translate(' + dm.x + 'px,' + dm.y + 'px) scale(' + dm.zoom + ')'; var z = $('#dm-zoom'); if (z) z.textContent = Math.round(dm.zoom * 100) + '%'; }
  function setDiagramZoom(z, cx, cy) {
    var body = $('#dm-body'); z = Math.max(0.08, Math.min(8, z)); if (cx == null) { cx = body.clientWidth / 2; cy = body.clientHeight / 2; }
    dm.x = cx - (cx - dm.x) * (z / dm.zoom); dm.y = cy - (cy - dm.y) * (z / dm.zoom); dm.zoom = z; applyDiagramTransform();
  }
  function setupModal() {
    var ov = $('#dm-overlay'), body = $('#dm-body'); if (!ov) return;
    $('#dm-in').addEventListener('click', function () { setDiagramZoom(dm.zoom * 1.25); });
    $('#dm-out').addEventListener('click', function () { setDiagramZoom(dm.zoom / 1.25); });
    $('#dm-reset').addEventListener('click', function () { var bw = body.clientWidth, bh = body.clientHeight; dm.zoom = Math.max(Math.min((bw - 60) / dm.w, (bh - 60) / dm.h, 1), 0.6); dm.x = Math.max(20, (bw - dm.w * dm.zoom) / 2); dm.y = Math.max(20, (bh - dm.h * dm.zoom) / 2); applyDiagramTransform(); });
    $('#dm-close').addEventListener('click', closeDiagramModal);
    ov.addEventListener('click', function (e) { if (e.target === ov) closeDiagramModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && ov.classList.contains('open')) closeDiagramModal(); });
    body.addEventListener('wheel', function (e) { e.preventDefault(); var r = body.getBoundingClientRect(); setDiagramZoom(dm.zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    var drag = null;
    body.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('.nd, .dom, .e')) return; drag = { x: e.clientX, y: e.clientY, ox: dm.x, oy: dm.y }; body.classList.add('dragging'); try { body.setPointerCapture(e.pointerId); } catch (er) { } });
    body.addEventListener('pointermove', function (e) { if (!drag) return; dm.x = drag.ox + e.clientX - drag.x; dm.y = drag.oy + e.clientY - drag.y; applyDiagramTransform(); });
    var fin = function () { drag = null; body.classList.remove('dragging'); }; body.addEventListener('pointerup', fin); body.addEventListener('pointercancel', fin);
  }
  var relSeq = 0;
  function openTableRelDiagram(rel, title) {
    if (!window.mermaid) return; var lim = function (s) { return String(s).replace(/[^A-Za-z0-9_ ]/g, ' ').trim() || 'x'; };
    var nodos = {}, n = 0, lines = ['flowchart LR'];
    var idDe = function (t) { if (!nodos[t]) nodos[t] = 'T' + (++n); return nodos[t]; };
    var centro = idDe(title); lines.push('  ' + centro + '[' + lim(title) + ']:::main');
    rel.forEach(function (r) { var o = idDe(r.other); lines.push('  ' + o + '[' + lim(r.other) + ']'); if (r.dir === 'out') lines.push('  ' + centro + ' -->|' + lim(r.col) + '| ' + o); else lines.push('  ' + o + ' -->|' + lim(r.col) + '| ' + centro); });
    lines.push('  classDef main fill:#0046AD,color:#ffffff,stroke:#0046AD');
    var id = 'rel-diagram-' + (++relSeq);
    window.mermaid.render(id, lines.join('\n')).then(function (r) { var d = document.createElement('div'); d.innerHTML = r.svg; var svg = d.querySelector('svg'); if (svg) openDiagramModal(svg, 'Relaciones de ' + title); }).catch(function () { });
  }

  document.addEventListener('DOMContentLoaded', function () {
    autoTabify(); setupModuleViews(); ensureDiagramControls(); setupModal(); computeDashboardStats(); computeModeloDatosStats(); setupModeloDatosExplorer();
    SEARCH_INDEX = buildSearchIndex();
    document.addEventListener('click', function (e) {
      var t = e.target; if (!t.closest) return;
      var h = t.closest(CARDS.split(',').map(function (c) { return c + ' > h4'; }).join(',')); if (h) { h.parentElement.classList.toggle('open'); return; }
      var a = t.closest('a[href^="#"]');
      if (a && !a.closest('.search-results')) { var id = a.getAttribute('href').slice(1); if (!id) return; e.preventDefault(); if (PAGES[id]) navigateTo(id); else revealAndScrollTo(id); return; }
      var sr = t.closest('a[data-sr]'); if (sr) { e.preventDefault(); var sid = sr.getAttribute('data-sr'); $('#search-results').classList.remove('open'); if (sid.indexOf('page-') === 0) navigateTo(sid.slice(5)); else revealAndScrollTo(sid); return; }
      var mc = t.closest('[data-mc-target],[data-heat-target]'); if (mc) { navigateTo(mc.getAttribute('data-mc-target') || mc.getAttribute('data-heat-target')); return; }
      var rb = t.closest('.rel-diagram-btn'); if (rb) { try { openTableRelDiagram(JSON.parse(rb.getAttribute('data-rel') || '[]'), rb.getAttribute('data-title') || 'Tabla'); } catch (er) { } return; }
      if (!t.closest('.search-box')) { var b = $('#search-results'); if (b) b.classList.remove('open'); }
    });
    document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-mc-target],[data-heat-target]')) { e.preventDefault(); e.target.click(); } });
    var si = $('#search-input'); if (si) { si.addEventListener('input', function () { renderSearchResults(si.value); }); si.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var f = $('#search-results a'); if (f) f.click(); } }); }
    var hb = $('#hamburger'); if (hb) hb.addEventListener('click', function () { if (window.innerWidth <= 960) document.body.classList.toggle('sidebar-open'); else document.body.classList.toggle('sidebar-collapsed'); });
    var ov = $('#sidebar-overlay'); if (ov) ov.addEventListener('click', function () { document.body.classList.remove('sidebar-open'); });
    // Sin esto el PDF pierde lo plegado y los diagramas aún sin dibujar.
    window.addEventListener('beforeprint', function () { $$('details').forEach(function (d) { if (!d.open) { d.setAttribute('data-print-open', ''); d.open = true; } }); $$('.page').forEach(function (p) { renderMermaidIn(p); }); });
    window.addEventListener('afterprint', function () { $$('details[data-print-open]').forEach(function (d) { d.open = false; d.removeAttribute('data-print-open'); }); });
    window.addEventListener('hashchange', function () { var k = location.hash.slice(1); if (PAGES[k]) navigateTo(k); else if (k) revealAndScrollTo(k); });
    var ini = location.hash.slice(1); if (ini && !PAGES[ini] && document.getElementById(ini)) revealAndScrollTo(ini); else navigateTo(ini || 'dashboard');
  });
  window.__reporte = { navigateTo: navigateTo, revealAndScrollTo: revealAndScrollTo, renderMermaidIn: renderMermaidIn, openDiagramModal: openDiagramModal };
})();
