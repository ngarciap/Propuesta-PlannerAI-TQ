(function () {
  'use strict';
  var CX = window.__CX || { blocks: {} };
  function csv(s) { return s ? s.split(',').filter(Boolean) : []; }
  function bar(s) { return s ? s.split('|').filter(Boolean) : []; }
  function st(svg) { return { hide: csv(svg.getAttribute('data-hide')), sel: bar(svg.getAttribute('data-sel')), blk: bar(svg.getAttribute('data-blk')), scope: svg.getAttribute('data-scope') || 'all', nbhide: bar(svg.getAttribute('data-nbhide')), pin: svg.getAttribute('data-pin') || '' }; }
  function put(svg, s) {
    svg.setAttribute('data-hide', s.hide.join(',')); svg.setAttribute('data-sel', s.sel.join('|')); svg.setAttribute('data-blk', s.blk.join('|')); svg.setAttribute('data-scope', s.scope); svg.setAttribute('data-nbhide', s.nbhide.join('|'));
    if (s.pin) svg.setAttribute('data-pin', s.pin); else svg.removeAttribute('data-pin');
  }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function otro(e, self) { var f = e.getAttribute('data-f'), t = e.getAttribute('data-t'); return f === self ? t : f; }
  function apply(svg) {
    var s = st(svg), kind = svg.getAttribute('data-kind'), self = svg.getAttribute('data-self') || '';
    var F = {}; s.sel.forEach(function (m) { F[m] = 1; });
    s.blk.forEach(function (b) { for (var m in CX.blocks) if (CX.blocks[m] === b) F[m] = 1; });
    var has = Object.keys(F).length > 0, vis = 0, ends = {};
    each(svg.querySelectorAll('.e'), function (e) {
      var f = e.getAttribute('data-f'), t = e.getAttribute('data-t'), ty = (e.getAttribute('class').match(/e-(\w+)/) || [])[1];
      var ok = s.hide.indexOf(ty) < 0;
      if (ok && kind === 'general' && has) { var a = !!F[f], b = !!F[t]; ok = s.scope === 'between' ? (a && b) : s.scope === 'out' ? (a !== b) : (a || b); }
      if (ok && kind === 'mod' && s.nbhide.indexOf(otro(e, self)) >= 0) ok = false;
      e.classList.toggle('off', !ok); e.classList.remove('on');
      if (ok) { vis++; ends[f] = 1; ends[t] = 1; }
    });
    if (kind === 'mod' && s.pin) { svg.classList.add('hl'); each(svg.querySelectorAll('.e'), function (e) { if (!e.classList.contains('off') && (e.getAttribute('data-f') === s.pin || e.getAttribute('data-t') === s.pin)) e.classList.add('on'); }); }
    else svg.classList.remove('hl');
    if (kind === 'general') {
      each(svg.querySelectorAll('.nd'), function (n) {
        var id = n.getAttribute('data-id'); n.classList.toggle('sel', !!F[id]); n.classList.toggle('nb', has && !F[id] && !!ends[id]); n.classList.toggle('dim', has && !F[id] && !ends[id]);
        n.setAttribute('aria-pressed', F[id] ? 'true' : 'false');
      });
      each(svg.querySelectorAll('.dom'), function (d) { d.classList.toggle('sel', s.blk.indexOf(d.getAttribute('data-block')) >= 0); });
      if (vis <= 40) svg.setAttribute('data-labels', 'on'); else svg.removeAttribute('data-labels');
    } else if (kind === 'mod') each(svg.querySelectorAll('.nd'), function (n) { n.classList.toggle('sel', !!s.pin && n.getAttribute('data-id') === s.pin); });
    svg.setAttribute('data-visible', vis);
    var blk = svg.closest('.diagram-block'), cnt = blk && blk.querySelector('.cxcount');
    if (cnt && !svg.closest('.dm-overlay')) cnt.textContent = vis + ' conexiones visibles de ' + svg.querySelectorAll('.e').length;
    return vis;
  }
  function svgDe(p) { var b = p.closest('.diagram-block'); return b && b.querySelector('.svg-diagram svg.cx'); }
  function sync(svg) {
    var b = svg.closest('.diagram-block'); var p = b && b.querySelector('.cxpanel'); if (!p || svg.closest('.dm-overlay')) return; var s = st(svg);
    each(p.querySelectorAll('input[data-cx]'), function (i) { i.checked = s.hide.indexOf(i.getAttribute('data-cx')) < 0; });
    each(p.querySelectorAll('input[data-m]'), function (i) { i.checked = s.sel.indexOf(i.getAttribute('data-m')) >= 0; });
    each(p.querySelectorAll('input[data-b]'), function (i) { i.checked = s.blk.indexOf(i.getAttribute('data-b')) >= 0; });
    each(p.querySelectorAll('input[data-nb]'), function (i) { i.checked = s.nbhide.indexOf(i.getAttribute('data-nb')) < 0; });
    each(p.querySelectorAll('input[data-scope]'), function (i) { i.checked = i.getAttribute('data-scope') === s.scope; });
  }
  function desdePanel(p) {
    var svg = svgDe(p); if (!svg) return; var s = st(svg);
    var sel = function (q, on) { return Array.prototype.filter.call(p.querySelectorAll(q), function (i) { return on ? i.checked : !i.checked; }); };
    s.hide = sel('input[data-cx]', false).map(function (i) { return i.getAttribute('data-cx'); });
    s.sel = sel('input[data-m]', true).map(function (i) { return i.getAttribute('data-m'); });
    s.blk = sel('input[data-b]', true).map(function (i) { return i.getAttribute('data-b'); });
    s.nbhide = sel('input[data-nb]', false).map(function (i) { return i.getAttribute('data-nb'); });
    var sc = p.querySelector('input[data-scope]:checked'); if (sc) s.scope = sc.getAttribute('data-scope');
    s.pin = ''; put(svg, s); apply(svg);
  }
  function irA(id) { if (window.__reporte && window.__reporte.revealAndScrollTo) window.__reporte.revealAndScrollTo(id); else location.hash = '#' + id; }
  function filtrarBloque(nombre) {
    var svg = document.querySelector('.svg-diagram svg.cx[data-kind="general"]'); if (!svg) return; var s = st(svg);
    s.sel = []; s.blk = [nombre]; s.pin = ''; s.scope = 'all'; put(svg, s); apply(svg); sync(svg);
    var b = svg.closest('.diagram-block'); if (b) irA(b.id);
  }
  window.__cxFiltrarBloque = filtrarBloque;
  document.addEventListener('change', function (e) { var i = e.target; var p = i.closest && i.closest('.cxpanel'); if (p && !i.classList.contains('cxsearch')) desdePanel(p); });
  document.addEventListener('input', function (e) {
    var i = e.target; if (!i.classList || !i.classList.contains('cxsearch')) return; var q = i.value.trim().toLowerCase(); var pn = i.closest('.cxpanel');
    each(pn.querySelectorAll('.cxlist label'), function (l) { l.style.display = !q || l.textContent.toLowerCase().indexOf(q) >= 0 ? '' : 'none'; });
    each(pn.querySelectorAll('.cxgrp'), function (g) { g.style.display = Array.prototype.some.call(g.querySelectorAll('label'), function (l) { return l.style.display !== 'none'; }) ? '' : 'none'; });
  });
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t.closest) return;
    var bt = t.closest('.cxall, .cxclear'); if (bt) {
      var svgB = svgDe(bt.closest('.cxpanel')); if (!svgB) return; var sB = st(svgB);
      sB.sel = []; sB.blk = []; sB.pin = ''; sB.scope = 'all'; sB.nbhide = []; sB.hide = bt.classList.contains('cxall') ? [] : csv(svgB.getAttribute('data-default-hide'));
      put(svgB, sB); apply(svgB); sync(svgB); return;
    }
    var g = t.closest('svg .nd-g, svg .dom-g');
    if (g) { e.preventDefault(); if (g.hasAttribute('data-goto')) irA(g.getAttribute('data-goto')); else if (g.hasAttribute('data-goto-cx')) filtrarBloque(g.getAttribute('data-goto-cx')); return; }
    var svg = t.closest('svg.cx'); if (!svg) return; var kind = svg.getAttribute('data-kind'), nd = t.closest('.nd'), s = st(svg);
    if (t.closest('.e')) { mostrarTip(t.closest('.e'), e.clientX, e.clientY, true); return; }
    if (kind === 'general') {
      var multi = e.shiftKey || e.ctrlKey || e.metaKey;
      if (nd) {
        var id = nd.getAttribute('data-id'), i = s.sel.indexOf(id);
        if (multi) { if (i >= 0) s.sel.splice(i, 1); else s.sel.push(id); }
        else if (i >= 0 && s.sel.length === 1 && !s.blk.length) { if (nd.hasAttribute('data-goto') && !svg.closest('.dm-overlay')) { irA(nd.getAttribute('data-goto')); return; } s.sel = []; }
        else { s.sel = [id]; s.blk = []; }
        put(svg, s); apply(svg); sync(svg); e.preventDefault(); return;
      }
      var dm = t.closest('.dom'); if (dm) {
        var b = dm.getAttribute('data-block'), j = s.blk.indexOf(b);
        if (multi) { if (j >= 0) s.blk.splice(j, 1); else s.blk.push(b); } else if (j >= 0 && s.blk.length === 1 && !s.sel.length) s.blk = []; else { s.blk = [b]; s.sel = []; }
        put(svg, s); apply(svg); sync(svg); e.preventDefault(); return;
      }
      if (s.sel.length || s.blk.length) { s.sel = []; s.blk = []; put(svg, s); apply(svg); sync(svg); }
    } else if (kind === 'mod' && nd) {
      var nid = nd.getAttribute('data-id');
      if (s.pin !== nid) { s.pin = nid; put(svg, s); apply(svg); e.preventDefault(); }
      else { s.pin = ''; put(svg, s); apply(svg); if (nd.hasAttribute('data-goto') && !svg.closest('.dm-overlay')) irA(nd.getAttribute('data-goto')); }
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target; if (!t.closest) return;
    var g = t.closest('svg .nd, svg .dom, svg .nd-g, svg .dom-g'); if (!g) return; e.preventDefault();
    g.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey }));
  });
  var tip = null, fijo = false;
  function tipEl() { if (!tip) { tip = document.createElement('div'); tip.className = 'cxtip'; tip.hidden = true; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip); } return tip; }
  function mostrarTip(el, x, y, tocar) {
    var txt = el.getAttribute('data-tip'); if (!txt) return; var t = tipEl(); var lineas = txt.split('\n');
    t.innerHTML = ''; var b = document.createElement('b'); b.textContent = lineas[0]; t.appendChild(b); if (lineas.length > 1) t.appendChild(document.createTextNode(lineas.slice(1).join('\n')));
    t.hidden = false; fijo = !!tocar;
    var w = t.offsetWidth, h = t.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    t.style.left = Math.max(8, Math.min(vw - w - 8, x + 14)) + 'px'; t.style.top = (y + 18 + h > vh ? Math.max(8, y - h - 12) : y + 18) + 'px';
  }
  function ocultarTip() { if (tip) tip.hidden = true; fijo = false; }
  document.addEventListener('mousemove', function (e) {
    var el = e.target.closest && e.target.closest('svg [data-tip]');
    if (el) mostrarTip(el, e.clientX, e.clientY, false); else if (!fijo) ocultarTip();
  });
  document.addEventListener('pointerdown', function (e) { if (!(e.target.closest && e.target.closest('svg .e'))) ocultarTip(); }, true);
  document.addEventListener('scroll', function () { if (!fijo) ocultarTip(); }, true);
  document.addEventListener('mouseover', function (e) {
    var nd = e.target.closest && e.target.closest('svg.cx .nd'); if (!nd) return; var svg = nd.closest('svg.cx'), s = st(svg);
    if (s.sel.length || s.blk.length || s.pin) return; var id = nd.getAttribute('data-id'); svg.classList.add('hl');
    each(svg.querySelectorAll('.e'), function (g) { if (!g.classList.contains('off') && (g.getAttribute('data-f') === id || g.getAttribute('data-t') === id)) g.classList.add('on'); });
  });
  document.addEventListener('mouseout', function (e) {
    var nd = e.target.closest && e.target.closest('svg.cx .nd'); if (!nd) return; var to = e.relatedTarget; if (to && nd.contains(to)) return; var svg = nd.closest('svg.cx'), s = st(svg);
    if (s.sel.length || s.blk.length || s.pin) return; svg.classList.remove('hl'); each(svg.querySelectorAll('.e.on'), function (g) { g.classList.remove('on'); });
  });
  function iniciar() {
    each(document.querySelectorAll('svg.cx'), function (svg) { if (!svg.hasAttribute('data-default-hide')) svg.setAttribute('data-default-hide', svg.getAttribute('data-hide') || ''); apply(svg); sync(svg); });
    each(document.querySelectorAll('.cxpanel'), function (p) { if (window.innerWidth >= 900 && p.getAttribute('data-open') === '1') p.open = true; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  window.__cxApply = apply;
})();
