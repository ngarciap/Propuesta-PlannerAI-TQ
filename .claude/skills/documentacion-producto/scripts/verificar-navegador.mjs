#!/usr/bin/env node
// Verifica el informe: reglas estáticas (verificar-informe.mjs) y después, en UNA sola sesión del navegador (Playwright del
// frontend del proyecto), consola y red, logo, barra lateral, diagramas Mermaid, «Ampliar», secuencias, infraestructura,
// patrones, arquitectura (cruces, filtros, modal), anclas, buscador y 390 px. Deja capturas y verificacion.json.
//
// Uso:  node scripts/verificar-navegador.mjs --html <salida>/PRODUCT.html [--md <salida>/PRODUCT.md] [--capturas <carpeta>] [--paginas 0]
// Capturas por defecto en <carpeta del html>/verificacion. Código de salida 1 si algo falla. No instala nada.
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { cargarChromium, lanzar, salir } from './_navegador.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));

function leerJson(ruta) {
    try {
        return JSON.parse(readFileSync(ruta, 'utf8'));
    } catch {
        return null;
    }
}

const JS_CRUCES = () => {
    const out = { svgs: 0, cruces: 0, ejemplos: [] };
    document.querySelectorAll('svg.cx').forEach((svg) => {
        out.svgs++;
        let obs = [];
        try { obs = JSON.parse(svg.getAttribute('data-obs') || '[]'); } catch (e) { /* sin obstáculos declarados */ }
        if (!obs.length) { svg.querySelectorAll('.nd').forEach((n) => { const r = n.querySelector('rect'); if (r) obs.push([n.getAttribute('data-id'), 'mod', +r.getAttribute('x'), +r.getAttribute('y'), +r.getAttribute('width'), +r.getAttribute('height')]); }); }
        svg.querySelectorAll('.e').forEach((e) => {
            const f = e.getAttribute('data-f'), t = e.getAttribute('data-t');
            const pts = (e.getAttribute('data-pts') || '').split(' ').filter(Boolean).map((p) => p.split(',').map(Number));
            for (const o of obs) {
                const [id, kind, x, y, w, h] = o; if (id === f || id === t || kind === 'area') continue;
                if (svg.getAttribute('data-kind') === 'mod' && ['fe', 'api', 'db'].includes(id)) continue;
                for (let i = 0; i < pts.length - 1; i++) {
                    const a = pts[i], b = pts[i + 1];
                    if (Math.max(a[0], b[0]) > x + 2 && Math.min(a[0], b[0]) < x + w - 2 && Math.max(a[1], b[1]) > y + 2 && Math.min(a[1], b[1]) < y + h - 2) { out.cruces++; if (out.ejemplos.length < 5) out.ejemplos.push(f + '>' + t + ' x ' + id); break; }
                }
            }
        });
    });
    return out;
};

const JS_LOGO = () => {
    const i = document.querySelector('.sidebar .brand-logo'); if (!i) return null;
    const r = i.getBoundingClientRect(), s = document.querySelector('.sidebar').getBoundingClientRect(), b = document.querySelector('.sidebar .brand'), t = document.querySelector('.sidebar .brand-text');
    const tr = t ? t.getBoundingClientRect() : null, cs = getComputedStyle(b), st = t ? t.querySelector('strong') : null;
    return {
        x: r.x - s.x, y: r.y - s.y, w: r.width, h: r.height, nw: i.naturalWidth, nh: i.naturalHeight, src: (i.getAttribute('src') || '').slice(0, 30), archivo: i.getAttribute('data-logo'), ok: i.complete && i.naturalWidth > 0,
        fondo: getComputedStyle(document.querySelector('.sidebar')).backgroundColor, barra: s.width, linea: parseFloat(cs.borderBottomWidth) || 0,
        separacion: tr ? tr.x - r.right : null, desfase_vertical: tr ? Math.abs((tr.y + tr.height / 2) - (r.y + r.height / 2)) : null, texto_alto: tr ? tr.height : null, texto_arriba: tr ? tr.y - r.y : null, titulo_px: st ? parseFloat(getComputedStyle(st).fontSize) : null,
    };
};

const JS_BARRA = () => {
    document.querySelectorAll('.sidebar details.nav-group').forEach((g) => { g.open = true; });
    const items = Array.from(document.querySelectorAll('.sidebar a.nav-link, .sidebar details.nav-group > summary'));
    const iconos = items.map((e) => { const s = e.querySelector('svg[data-icon]'); return { t: (e.textContent || '').trim().slice(0, 40), n: s ? s.getAttribute('data-icon') : null, h: s ? s.innerHTML : null }; });
    const porNombre = {}, porForma = {};
    iconos.forEach((i) => { (porNombre[i.n] = porNombre[i.n] || []).push(i.t); (porForma[i.h] = porForma[i.h] || []).push(i.t); });
    const repetidos = Object.entries(porNombre).filter(([n, l]) => l.length > 1).map(([n, l]) => n + ': ' + l.join(' | '));
    const formas = Object.values(porForma).filter((l) => l.length > 1).map((l) => l.join(' | '));
    const genericos = iconos.filter((i) => i.n === 'modulo' || !i.n).map((i) => i.t);
    const mono = iconos.filter((i) => i.n && i.n.indexOf('mono-') === 0).map((i) => i.t);
    const sangria = Array.from(document.querySelectorAll('.sidebar details.nav-group')).map((g) => {
        const a = g.querySelector('summary .group-icon'), c = g.querySelector('.side-submenu a.nav-link .nav-icon'), sm = g.querySelector('.side-submenu');
        return { carpeta: (g.querySelector('summary').textContent || '').trim(), sangria: a && c ? c.getBoundingClientRect().x - a.getBoundingClientRect().x : null, guia: sm ? parseFloat(getComputedStyle(sm).borderLeftWidth) : 0 };
    });
    return { total: iconos.length, repetidos, formas, genericos, mono, sangria };
};

const JS_ACTIVA = () => {
    const a = document.querySelector('.sidebar a.nav-link.active'); if (!a) return null;
    const g = a.closest('details.nav-group'), s = g ? g.querySelector('summary') : null;
    const est = (e) => { const c = getComputedStyle(e); return { fondo: c.backgroundColor, color: c.color, peso: c.fontWeight }; };
    return {
        texto: (a.textContent || '').trim(), item: est(a), carpeta: s ? est(s) : null, abierta: g ? g.open : null,
        marcadas: Array.from(document.querySelectorAll('.sidebar details.nav-group.has-active')).map((d) => d.querySelector('summary').textContent.trim()),
    };
};

const JS_CX_INICIAL = (sel) => {
    const s = document.querySelector(sel), p = document.querySelector('#arq-conexiones .cxpanel'); if (!s || !p) return null;
    const chips = Array.from(p.querySelectorAll('input[data-cx]')), vis = Array.from(s.querySelectorAll('.e:not(.off)'));
    const tipoDe = (e) => (Array.from(e.classList).find((c) => c.indexOf('e-') === 0) || '').slice(2);
    const cnt = p.querySelector('.cxcount');
    return {
        marcados: chips.filter((i) => i.checked).map((i) => i.dataset.cx), disponibles: chips.map((i) => i.dataset.cx), tipos_visibles: Array.from(new Set(vis.map(tipoDe))), visibles: vis.length,
        total: s.querySelectorAll('.e').length, contador: cnt ? cnt.textContent.trim() : '',
    };
};

const JS_AMPLIAR = () => {
    const sel = 'rect, polygon, circle, ellipse, path, line, polyline, text, tspan, foreignObject div, foreignObject span, foreignObject p';
    const est = (e) => { const c = getComputedStyle(e); return [c.fill, c.stroke, c.strokeWidth, c.opacity, c.display, c.visibility, c.color, c.fontSize, c.fontFamily, c.backgroundColor].join('|'); };
    const salida = { probados: 0, sinDibujar: 0, fallos: [] };
    for (const btn of document.querySelectorAll('.page.active .btn-ampliar')) {
        const tools = btn.closest('.diagram-tools'); const wrap = tools && tools.nextElementSibling; const orig = wrap && wrap.querySelector('svg');
        const bloque = btn.closest('.diagram-block,.exec-diagram'); const h = bloque && bloque.querySelector('h4,h5');
        const titulo = ((h && h.textContent) || 'Diagrama').trim().slice(0, 70);
        if (!orig) { salida.sinDibujar++; continue; }
        btn.click();
        const clon = document.querySelector('#dm-canvas svg');
        if (!clon) { salida.fallos.push({ titulo, error: 'el modal no abrió el diagrama' }); continue; }
        salida.probados++;
        const a = Array.from(orig.querySelectorAll(sel)), b = Array.from(clon.querySelectorAll(sel)); let dif = 0, ej = null;
        if (a.length !== b.length) { dif = Math.abs(a.length - b.length); ej = 'formas ' + a.length + ' → ' + b.length; }
        for (let i = 0; i < Math.min(a.length, b.length); i++) { const x = est(a[i]), y = est(b[i]); if (x !== y) { dif++; if (!ej) ej = a[i].tagName + ': ' + x.split('|').slice(0, 3).join(' ') + ' → ' + y.split('|').slice(0, 3).join(' '); } }
        let rotas = 0, repetidos = 0;
        clon.querySelectorAll('*').forEach((el) => { for (const at of el.attributes) { const m = at.name !== 'id' && at.value.match(/url\(#([^)]+)\)/); if (m && !clon.querySelector('[id="' + m[1].replace(/"/g, '\\"') + '"]')) rotas++; } });
        clon.querySelectorAll('[id]').forEach((el) => { if (document.querySelectorAll('[id="' + el.id.replace(/"/g, '\\"') + '"]').length > 1) repetidos++; });
        if (dif || rotas || repetidos) salida.fallos.push({ titulo, formasConEstiloDistinto: dif, ejemplo: ej, referenciasRotas: rotas, idsRepetidos: repetidos, formas: a.length });
        const cerrar = document.querySelector('#dm-close'); if (cerrar) cerrar.click();
    }
    return salida;
};

const JS_DETALLE_INFRA = () => {
    const p = document.querySelector('#page-infraestructura'); if (!p) return null;
    const txt = (e) => (e.innerText || e.textContent || '').replace(/\s+/g, ' ').trim();
    const diag = Array.from(p.querySelectorAll('[data-diagrama]')).map((b) => ({
        id: b.id || '',
        etiquetas: Array.from(b.querySelectorAll('.edgeLabel')).map(txt),
        clusters: Array.from(b.querySelectorAll('.cluster-label, .cluster text')).map(txt),
        nodos: Array.from(b.querySelectorAll('.node')).map(txt),
    }));
    return { diag, texto: txt(p) };
};

const irA = async (pg, k, ms) => {
    await pg.evaluate((x) => { location.hash = '#' + x; }, k);
    await pg.waitForTimeout(ms);
};

const abrirGrupoActivo = (pg, abrir) => pg.evaluate((v) => { const g = document.querySelector('.sidebar a.nav-link.active').closest('details'); if (g) g.open = v; }, abrir);

function revisarLogo(L, R, ancho) {
    if (!L || !L.ok) {
        R.fallos.push(`[${ancho}] El logo no aparece en la barra lateral.`);
        return;
    }
    const cerca = (v, objetivo, tol = 1.5) => v !== null && v !== undefined && Math.abs(v - objetivo) <= tol;
    if (!(cerca(L.x, 16) && cerca(L.y, 20))) R.fallos.push(`[${ancho}] El logo no está a 16 px del borde y a 20 px del tope de la barra (x=${L.x.toFixed(1)}, y=${L.y.toFixed(1)}).`);
    if (!(cerca(L.w, 40, 2) && cerca(L.h, 40, 2))) R.fallos.push(`[${ancho}] El logo no mide 40×40 px (${L.w.toFixed(0)}×${L.h.toFixed(0)}).`);
    if (!cerca(L.separacion, 12, 2)) R.fallos.push(`[${ancho}] La separación entre el logo y el texto no es de 12 px (${L.separacion}).`);
    if (L.texto_alto !== null && L.texto_alto <= 41 && (L.desfase_vertical === null || L.desfase_vertical > 3)) R.fallos.push(`[${ancho}] El texto de la marca no está centrado verticalmente con el logo (${L.desfase_vertical}).`);
    if (L.texto_arriba !== null && L.texto_arriba < -1.5) R.fallos.push(`[${ancho}] El texto de la marca sube por encima del logo (${L.texto_arriba}).`);
    if (L.linea < 1) R.fallos.push(`[${ancho}] Falta la línea de 1 px bajo el bloque de la marca.`);
    if (!cerca(L.barra, 256, 1)) R.fallos.push(`[${ancho}] La barra lateral no mide 256 px (${L.barra.toFixed(0)}).`);
    if (!L.src.startsWith('data:image')) R.fallos.push(`[${ancho}] El logo no está incrustado como data URI.`);
    if (!(L.archivo || '').endsWith('.svg') && L.nw < 2 * L.w) R.avisos.push('El logo PNG tiene poca resolución para pantallas de alta densidad.');
}

async function revisarBarra(pg, R, cap, mod, otra) {
    const B = await pg.evaluate(JS_BARRA);
    R.barra = B;
    if (B.repetidos.length || B.formas.length) R.fallos.push('Íconos repetidos en la barra lateral: ' + [...B.repetidos, ...B.formas].slice(0, 4).join('; ') + '.');
    if (B.genericos.length) R.fallos.push('Ítems de la barra con el ícono genérico o sin ícono: ' + B.genericos.slice(0, 6).join(', ') + '.');
    if (B.mono.length) R.avisos.push('Íconos de monograma (el catálogo de íconos se agotó o no hubo coincidencia): ' + B.mono.slice(0, 6).join(', ') + '. Amplía assets/iconos.json.');
    for (const s of B.sangria) {
        if (s.sangria === null) continue;
        if (s.sangria < 12) R.fallos.push(`Los ítems de la carpeta «${s.carpeta}» no están sangrados respecto a ella (${s.sangria.toFixed(0)} px).`);
        if (s.guia < 1) R.fallos.push(`Falta la línea guía de 1 px en los ítems de la carpeta «${s.carpeta}».`);
    }
    for (const [k, etiqueta] of [[mod, 'módulo'], [otra, 'transversal']]) {
        if (!k) continue;
        await irA(pg, k, 300);
        const A1 = await pg.evaluate(JS_ACTIVA);
        await abrirGrupoActivo(pg, false);
        await pg.waitForTimeout(150);
        const A2 = await pg.evaluate(JS_ACTIVA);
        (R.barra_activa ??= {})[etiqueta] = { abierta: A1, plegada: A2 };
        if (etiqueta === 'módulo') {
            await abrirGrupoActivo(pg, false);
            await pg.locator('.sidebar').screenshot({ path: join(cap, 'barra-carpeta-plegada-1440.png') });
            R.capturas.push('barra-carpeta-plegada-1440.png');
        }
        await abrirGrupoActivo(pg, true);
        await pg.waitForTimeout(100);
        if (etiqueta === 'módulo') {
            await pg.locator('.sidebar').screenshot({ path: join(cap, 'barra-1440.png') });
            R.capturas.push('barra-1440.png');
        }
        for (const [estado, A] of [['abierta', A1], ['plegada', A2]]) {
            if (!A || !A.carpeta) {
                R.fallos.push(`No hay sección activa o carpeta en la barra (${etiqueta}, ${estado}).`);
                continue;
            }
            if (JSON.stringify(A.carpeta) !== JSON.stringify(A.item)) R.fallos.push(`La carpeta de «${A.texto}» no se marca como el ítem activo con la carpeta ${estado}: ${JSON.stringify(A.carpeta)} frente a ${JSON.stringify(A.item)}.`);
            if (A.marcadas.length !== 1) R.fallos.push(`Debe haber exactamente una carpeta marcada (${etiqueta}, ${estado}) y hay ${JSON.stringify(A.marcadas)}.`);
        }
    }
}

async function revisarAmpliar(pg, R, pagina) {
    const r = await pg.evaluate(JS_AMPLIAR);
    const A = (R.ampliar ??= { probados: 0, sin_dibujar: 0, fallos: 0 });
    A.probados += r.probados;
    A.sin_dibujar += r.sinDibujar;
    for (const f of r.fallos) {
        A.fallos++;
        if (f.error) {
            R.fallos.push(`Página ${pagina}: «Ampliar» del diagrama «${f.titulo}» falla: ${f.error}.`);
            continue;
        }
        const partes = [];
        if (f.formasConEstiloDistinto) partes.push(`${f.formasConEstiloDistinto} de ${f.formas} formas cambian de estilo al ampliar (${f.ejemplo})`);
        if (f.referenciasRotas) partes.push(`${f.referenciasRotas} referencias url(#…) sin destino`);
        if (f.idsRepetidos) partes.push(`${f.idsRepetidos} ids repetidos con el original`);
        R.fallos.push(`Página ${pagina}: el diagrama «${f.titulo}» pierde el aspecto en «Ampliar»: ${partes.join('; ')}.`);
    }
    await pg.evaluate(() => { const c = document.querySelector('#dm-close'); if (c && document.querySelector('#dm-overlay.open')) c.click(); });
}

async function contarSecuencias(pg, R, html, mermaidOk) {
    const S = await pg.evaluate(() => {
        const b = Array.from(document.querySelectorAll('[data-diagrama="sequence"]'));
        return { total: b.length, dibujados: b.filter((x) => x.querySelector('pre.mermaid svg')).length, errores: b.filter((x) => /Syntax error|Parse error/i.test(x.textContent) || x.querySelector('[aria-roledescription="error"]')).length };
    });
    const resumen = join(dirname(html), 'datos', 'resumen.json');
    let esperado = null, maximo = null;
    if (existsSync(resumen)) {
        const sq = leerJson(resumen)?.secuencias ?? {};
        esperado = sq.requeridas ?? null;
        maximo = sq.maximo ?? null;
        S.candidatas = sq.candidatas ?? null;
    }
    S.esperadas = esperado;
    S.maximo = maximo;
    R.secuencias = S;
    if (esperado === null) {
        R.avisos.push('Sin datos/resumen.json no se puede comprobar cuántas secuencias se esperaban; solo se exige que no pasen de 10.');
        maximo = 10;
    }
    if (maximo !== null && S.total > maximo) R.fallos.push(`Hay ${S.total} diagramas de secuencia y el máximo es ${maximo}.`);
    if (esperado !== null && S.total !== esperado) R.fallos.push(`Hay ${S.total} diagramas de secuencia y se esperaban min(candidatas, ${maximo}) = ${esperado} (candidatas: ${S.candidatas}).`);
    if (mermaidOk && (S.dibujados < S.total || S.errores)) R.fallos.push(`Secuencias: ${S.total - S.dibujados} sin dibujar y ${S.errores} con error de sintaxis.`);
}

async function revisarInfra(pg, R, html, claves, mermaidOk, cap) {
    const resumen = join(dirname(html), 'datos', 'resumen.json');
    const inf = existsSync(resumen) ? (leerJson(resumen)?.infraestructura ?? null) : null;
    if (inf === null) {
        R.avisos.push('Sin datos/resumen.json no se puede comprobar el diagrama de infraestructura.');
        return;
    }
    if (!claves.includes('infraestructura')) {
        if (inf.suficiente) R.fallos.push('Hay datos suficientes de infraestructura pero falta la página de Infraestructura.');
        return;
    }
    await irA(pg, 'infraestructura', 600);
    const r = await pg.evaluate(() => {
        const p = document.querySelector('#page-infraestructura');
        const d = p ? Array.from(p.querySelectorAll('[data-diagrama] pre.mermaid')) : [];
        return { diagramas: d.length, dibujados: d.filter((x) => x.querySelector('svg')).length, aviso: !!document.querySelector('#infra-sin-diagrama') };
    });
    R.infra = { ...r, suficiente: inf.suficiente, puntaje: inf.puntaje, umbral: inf.umbral };
    if (inf.suficiente) {
        if (!r.diagramas) R.fallos.push(`Hay datos suficientes de infraestructura (${inf.puntaje}, umbral ${inf.umbral}) pero la página no tiene diagrama.`);
        else if (mermaidOk && r.dibujados < r.diagramas) R.fallos.push('El diagrama de infraestructura no se dibujó.');
        if (r.aviso) R.fallos.push('La página dice que no hay datos suficientes para el diagrama de infraestructura, pero el resumen indica que sí.');
    } else if (!r.aviso) {
        R.fallos.push('No hay datos suficientes de infraestructura y la página no explica por qué se omite el diagrama.');
    }
    if (inf.suficiente && mermaidOk && r.diagramas && r.dibujados === r.diagramas) await revisarDetalleInfra(pg, R, html);
    await pg.locator('#page-infraestructura').screenshot({ path: join(cap, 'infraestructura-1440.png') });
    R.capturas.push('infraestructura-1440.png');
}

async function revisarDetalleInfra(pg, R, html) {
    const d = await pg.evaluate(JS_DETALLE_INFRA);
    if (!d) return;
    const desnudas = [];
    let conQc = 0;
    for (const g of d.diag) {
        for (const e of g.etiquetas) {
            if (e.split(/\s+/).filter(Boolean).length < 4) desnudas.push(e || '(sin etiqueta)');
            if (e.includes('Qué:')) {
                if (!e.includes('Cómo:')) R.fallos.push(`Infraestructura: una flecha dice «Qué» pero no «Cómo»: «${e.slice(0, 60)}».`);
                else conQc++;
            }
        }
    }
    if (desnudas.length) R.fallos.push(`Infraestructura: ${desnudas.length} flechas sin detalle (etiquetas de menos de 4 palabras, p. ej. «${desnudas[0]}»): cada flecha debe decir qué viaja, cómo y, si consta, cuándo.`);
    const integ = join(dirname(html), 'datos', 'integraciones.json');
    let esperados = 0;
    if (existsSync(integ)) {
        const j = leerJson(integ);
        esperados = Array.isArray(j) ? j.reduce((n, x) => n + (x.flujos ?? []).length, 0) : 0;
    }
    if (conQc < esperados) R.fallos.push(`Infraestructura: hay ${esperados} flujos de integración (datos/integraciones.json) y solo ${conQc} flechas con «Qué» y «Cómo».`);
    const resumen = join(dirname(html), 'datos', 'resumen.json');
    const amb = (existsSync(resumen) ? leerJson(resumen)?.infraestructura?.ambientesDetalle : null) ?? [];
    const recuadros = d.diag.reduce((n, g) => n + g.clusters.filter((c) => c.startsWith('Ambiente ')).length, 0);
    if (amb.length && recuadros < amb.length) R.fallos.push(`Infraestructura: hay ${amb.length} ambientes con detalle en los pipelines y el diagrama solo muestra ${recuadros}.`);
    if (amb.some((a) => a.entorno) && !d.texto.includes('Entorno:')) R.fallos.push('Infraestructura: los pipelines declaran el entorno de cada ambiente y el diagrama no lo muestra.');
    R.infra_detalle = { flechas: d.diag.reduce((n, g) => n + g.etiquetas.length, 0), sin_detalle: desnudas.length, con_que_y_como: conQc, flujos_esperados: esperados, ambientes: amb.length, recuadros_ambiente: recuadros };
}

async function revisarPatrones(pg, R, html) {
    const pj = join(dirname(html), 'datos', 'patrones.json');
    if (!existsSync(pj)) {
        R.avisos.push('Sin datos/patrones.json no se puede comprobar la sección de patrones.');
        return;
    }
    const P = leerJson(pj);
    if (!P) {
        R.fallos.push('datos/patrones.json no es JSON válido.');
        return;
    }
    const ids = new Set(['arquitectura', 'diseno'].flatMap((k) => (P[k] ?? []).map((x) => 'arq-pat-' + x.id)));
    const r = await pg.evaluate(() => {
        const d = Array.from(document.querySelectorAll('#arq-patrones details.pat'));
        return {
            bloque: !!document.querySelector('#arq-patrones'), fichas: d.length, filas: document.querySelectorAll('#arq-patrones .pat-tabla tbody tr').length,
            sinEvidencia: d.filter((x) => !x.querySelector('.pat-evid li')).length, sinTexto: d.filter((x) => !/Qué es\./.test(x.textContent)).length, ids: d.map((x) => x.id),
        };
    });
    R.patrones = { esperados: ids.size, fichas: r.fichas, filas: r.filas, sin_evidencia: r.sinEvidencia };
    if (!ids.size) return;
    if (!r.bloque) {
        R.fallos.push('Hay patrones detectados (datos/patrones.json) pero falta la sección «Patrones de arquitectura y de diseño» en la página de arquitectura.');
        return;
    }
    if (r.fichas !== ids.size || r.filas !== ids.size) R.fallos.push(`Patrones: ${ids.size} en datos/patrones.json, ${r.fichas} fichas y ${r.filas} filas en la tabla.`);
    if (r.sinEvidencia || r.sinTexto) R.fallos.push(`Patrones: ${r.sinEvidencia} fichas sin evidencia y ${r.sinTexto} sin explicación: no se lista un patrón que no se pueda rastrear en el código.`);
    const extra = r.ids.filter((x) => !ids.has(x)).sort();
    if (extra.length) R.fallos.push('Patrones en el HTML que no están en datos/patrones.json (inventados): ' + extra.slice(0, 5).join(', '));
}

function argumentos() {
    const a = { html: null, md: null, capturas: null, paginas: 0 };
    const v = process.argv.slice(2);
    for (let i = 0; i < v.length; i++) {
        if (v[i] === '--help' || v[i] === '-h') {
            console.log('Uso: node scripts/verificar-navegador.mjs --html <salida>/PRODUCT.html [--md <salida>/PRODUCT.md] [--capturas <carpeta>] [--paginas 0]');
            process.exit(0);
        } else if (['--html', '--md', '--capturas'].includes(v[i])) a[v[i].slice(2)] = v[++i];
        else if (v[i] === '--paginas') a.paginas = parseInt(v[++i], 10) || 0;
        else salir(`Argumento desconocido: ${v[i]}`);
    }
    if (!a.html) salir('Falta --html <ruta del PRODUCT.html>.');
    return a;
}

async function main() {
    const a = argumentos();
    const html = resolve(a.html);
    if (!existsSync(html)) salir(`No existe ${html}. Genera antes el reporte con scripts/generar_reporte.js.`);
    const cap = a.capturas ? resolve(a.capturas) : join(dirname(html), 'verificacion');
    mkdirSync(cap, { recursive: true });
    const R0 = { fallos: [], avisos: [] };
    const md = a.md ? resolve(a.md) : join(dirname(html), 'PRODUCT.md');
    const archivos = [html, ...(existsSync(md) ? [md] : [])];
    if (!existsSync(md)) R0.avisos.push(`No hay ${md.split(/[\\/]/).pop()} junto al HTML: el informe sale sin las secciones para Soporte (válido solo con formato solo-html).`);
    const est = spawnSync('node', [join(AQUI, 'verificar-informe.mjs'), ...archivos], { encoding: 'utf8' });
    if (est.error) {
        R0.fallos.push('Falta Node.js para las reglas estáticas (verificar-informe.mjs).');
    } else {
        const lineas = est.stdout.split('\n').map((x) => x.trim());
        lineas.forEach((x, i) => {
            if (x.startsWith('[ERROR]') || x.startsWith('[AVISO]')) {
                const det = lineas[i + 1] ?? '';
                (x.startsWith('[ERROR]') ? R0.fallos : R0.avisos).push('Estático: ' + x.split('] ').slice(1).join('] ') + (det ? ' — ' + det : ''));
            }
        });
        console.log(`Reglas estáticas: ${R0.fallos.length} errores, ${R0.avisos.length} avisos`);
    }
    const armado = join(dirname(html), 'datos', 'armado.json');
    if (existsSync(armado)) {
        const n = leerJson(armado)?.modulos ?? 0;
        if (n > 12) R0.avisos.push(`El informe tiene ${n} módulos de negocio: agrupa los PAN por proceso en ajustes.json → areas (orientación: 4 a 10).`);
    }
    const chromium = cargarChromium();
    const url = pathToFileURL(html).href;
    const R = { html, fallos: [...R0.fallos], avisos: [...R0.avisos], paginas: {}, capturas: [] };
    const t0 = Date.now();
    const nav = await lanzar(chromium);
    console.log(`Navegador abierto en ${Math.round((Date.now() - t0) / 1000)} s`);
    // Detrás del proxy corporativo Chromium no confía en la CA del proxy y Mermaid (CDN con SRI) fallaría; los usuarios reales sí la confían.
    let ctx = await nav.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true });
    let pg = await ctx.newPage();
    const consola = [], red = [];
    pg.on('console', (m) => { if (m.type() === 'error') consola.push(m.text()); });
    pg.on('pageerror', (e) => consola.push('pageerror: ' + String(e)));
    pg.on('requestfailed', (r) => red.push(r.url()));
    pg.on('request', (r) => {
        const u = r.url();
        if (!u.startsWith('file:') && !u.startsWith('data:') && !['cdn.jsdelivr.net/npm/mermaid', 'fonts.googleapis.com', 'fonts.gstatic.com'].some((h) => u.includes(h))) R.fallos.push('Petición de red no permitida: ' + u);
    });
    await pg.goto(url);
    try {
        await pg.waitForLoadState('networkidle', { timeout: 20000 });
    } catch {
        R.avisos.push('La red no quedó en reposo en 20 s (CDN lento o sin conexión).');
    }
    await pg.waitForTimeout(800);
    const mermaidOk = await pg.evaluate(() => !!window.mermaid);
    if (!mermaidOk) R.avisos.push('Mermaid no cargó (sin conexión al CDN): los diagramas Mermaid no se pueden verificar en esta máquina.');
    const L = await pg.evaluate(JS_LOGO);
    R.logo = L;
    revisarLogo(L, R, '1440');
    await pg.locator('.sidebar .brand').screenshot({ path: join(cap, 'logo-barra-1440.png') });
    R.capturas.push('logo-barra-1440.png');
    await pg.screenshot({ path: join(cap, 'panel-1440.png') });
    R.capturas.push('panel-1440.png');
    const todas = await pg.evaluate(() => Object.keys(window.__PAGES || {}));
    const claves = a.paginas ? todas.slice(0, a.paginas) : todas;
    for (const k of claves) {
        await irA(pg, k, 250);
        try {
            await pg.waitForFunction(() => Array.from(document.querySelectorAll('.page.active pre.mermaid')).every((p) => p.querySelector('svg') || !window.mermaid), undefined, { timeout: 15000 });
        } catch { /* se mide igual abajo */ }
        const r = await pg.evaluate(() => {
            const pre = Array.from(document.querySelectorAll('.page.active pre.mermaid'));
            const err = pre.filter((p) => /Syntax error|Parse error/i.test(p.textContent) || p.querySelector('[aria-roledescription="error"]')).length;
            return { mermaid: pre.length, dibujados: pre.filter((p) => p.querySelector('svg')).length, errores: err, scroll: document.documentElement.scrollWidth - window.innerWidth };
        });
        R.paginas[k] = r;
        if (mermaidOk && r.dibujados < r.mermaid) R.fallos.push(`Página ${k}: ${r.mermaid - r.dibujados} diagramas Mermaid sin dibujar.`);
        if (r.errores) R.fallos.push(`Página ${k}: ${r.errores} diagramas Mermaid con error de sintaxis.`);
        if (r.scroll > 1) R.fallos.push(`Página ${k}: scroll horizontal de ${r.scroll} px a 1440.`);
        await revisarAmpliar(pg, R, k);
    }
    const rotas = await pg.evaluate(() => Array.from(document.querySelectorAll('a.chip[href^="#"]')).map((x) => x.getAttribute('href').slice(1)).filter((id) => !document.getElementById(id) && !(window.__PAGES || {})[id]));
    const rotasU = [...new Set(rotas)].sort();
    R.anclas_rotas = rotasU.slice(0, 30);
    if (rotas.length) R.fallos.push(`${rotasU.length} anclas rotas (p. ej. ${rotasU.slice(0, 5).join(', ')}).`);
    await pg.fill('#search-input', 'PAN');
    await pg.waitForTimeout(200);
    R.buscador_resultados = await pg.locator('#search-results a').count();
    await pg.fill('#search-input', '');
    await contarSecuencias(pg, R, html, mermaidOk);
    await revisarInfra(pg, R, html, claves, mermaidOk, cap);
    const dep = await pg.evaluate(() => ({ id: !!document.getElementById('diag-dependencias'), texto: /Dependencias entre módulos funcionales/i.test(document.body.textContent) }));
    if (dep.id || dep.texto) R.fallos.push('Sigue apareciendo el diagrama «Dependencias entre módulos funcionales».');
    let mid = null;
    if (todas.includes('arquitectura')) {
        await irA(pg, 'arquitectura', 500);
        const A = await pg.evaluate(() => ({
            general: document.querySelectorAll('svg.arq-general').length, cx: document.querySelectorAll('svg.cx[data-kind="general"]').length, mods: document.querySelectorAll('details.arq-mod').length,
            svgmods: document.querySelectorAll('svg.cx[data-kind="mod"]').length, aristas: document.querySelectorAll('svg.cx[data-kind="general"] .e').length,
        }));
        R.arquitectura = A;
        await revisarPatrones(pg, R, html);
        if (!A.general || !A.cx) R.fallos.push('Falta el diagrama general o el de conexiones.');
        if (A.mods !== A.svgmods) R.fallos.push(`Diagramas por módulo incompletos: ${A.svgmods} de ${A.mods}.`);
        const X = await pg.evaluate(JS_CRUCES);
        R.arquitectura.cruces = X;
        if (X.cruces) R.fallos.push(`${X.cruces} flechas cruzan cajas (p. ej. ${JSON.stringify(X.ejemplos.slice(0, 3))}).`);
        await pg.locator('#arq-general').screenshot({ path: join(cap, 'arq-general-1440.png') });
        await pg.locator('#arq-conexiones').screenshot({ path: join(cap, 'arq-conexiones-1440.png') });
        R.capturas.push('arq-general-1440.png', 'arq-conexiones-1440.png');
        const sel = "svg.cx[data-kind='general']";
        const I0 = await pg.evaluate(JS_CX_INICIAL, sel);
        R.arquitectura.conexiones_inicial = I0;
        const esperadoTipo = I0 && I0.disponibles.includes('cod') ? 'cod' : (I0 && I0.disponibles.length ? I0.disponibles[0] : null);

        const revisarInicial = (E, donde) => {
            if (!E || !esperadoTipo) {
                R.fallos.push(`${donde}: no se pudo leer el estado del diagrama de conexiones.`);
                return;
            }
            if (JSON.stringify(E.marcados) !== JSON.stringify([esperadoTipo])) R.fallos.push(`${donde}: el diagrama de conexiones debe abrir con solo «${esperadoTipo}» marcado y tiene ${JSON.stringify(E.marcados)}.`);
            if (!(E.tipos_visibles.length === 0 || (E.tipos_visibles.length === 1 && E.tipos_visibles[0] === esperadoTipo))) R.fallos.push(`${donde}: el diagrama de conexiones muestra tipos que no son «${esperadoTipo}»: ${JSON.stringify(E.tipos_visibles)}.`);
            if (!E.contador.startsWith(`${E.visibles} conexiones visibles de ${E.total}`)) R.fallos.push(`${donde}: el contador dice «${E.contador}» y hay ${E.visibles} visibles de ${E.total}.`);
            if (E.disponibles.length > 1 && E.marcados.length === E.disponibles.length) R.fallos.push(`${donde}: los demás tipos de conexión no están desmarcados.`);
        };

        revisarInicial(I0, 'Al cargar');
        await pg.locator('#arq-conexiones .cxpanel > summary').click();
        await pg.waitForTimeout(150);
        const total = A.aristas;
        mid = await pg.evaluate((s) => {
            const svg = document.querySelector(s); const c = {};
            svg.querySelectorAll('.e').forEach((e) => { c[e.dataset.f] = (c[e.dataset.f] || 0) + 1; c[e.dataset.t] = (c[e.dataset.t] || 0) + 1; });
            return Object.entries(c).filter((x) => !x[0].startsWith('x:')).sort((p, q) => q[1] - p[1])[0][0];
        }, sel);
        await pg.locator(`${sel} .nd[data-id='${mid}']`).click();
        await pg.waitForTimeout(250);
        const C1 = await pg.evaluate(([s, id]) => {
            const svg = document.querySelector(s); const v = Array.from(svg.querySelectorAll('.e:not(.off)'));
            return { visibles: v.length, ajenas: v.filter((e) => e.dataset.f !== id && e.dataset.t !== id).length, seleccionado: svg.querySelector('.nd.sel') ? svg.querySelector('.nd.sel').dataset.id : null };
        }, [sel, mid]);
        R.arquitectura.clic_modulo = { ...C1, modulo: mid, total };
        if (!(C1.visibles > 0 && C1.visibles < total && C1.ajenas === 0)) R.fallos.push(`El clic en un módulo no deja solo sus conexiones: ${JSON.stringify(C1)}.`);
        await pg.locator('#arq-conexiones').screenshot({ path: join(cap, 'arq-conexiones-clic-1440.png') });
        R.capturas.push('arq-conexiones-clic-1440.png');
        await pg.locator('#arq-conexiones .cxall').click();
        await pg.waitForTimeout(150);
        const tipo = await pg.locator('#arq-conexiones input[data-cx]').first().getAttribute('data-cx');
        await pg.locator('#arq-conexiones input[data-cx]').first().uncheck();
        await pg.waitForTimeout(150);
        const quedan = await pg.evaluate(([s, t]) => document.querySelectorAll(s + ' .e-' + t + ':not(.off)').length, [sel, tipo]);
        R.arquitectura.filtro_tipo = { tipo, visibles_de_ese_tipo: quedan };
        if (quedan) R.fallos.push(`El filtro por tipo no oculta las conexiones «${tipo}».`);
        await pg.locator('#arq-conexiones .cxall').click();
        await pg.locator('#arq-conexiones input[data-b]').first().check();
        await pg.locator("#arq-conexiones input[data-scope='between']").check();
        await pg.waitForTimeout(150);
        const B = await pg.evaluate((s) => {
            const svg = document.querySelector(s); const b = svg.getAttribute('data-blk'); const blocks = (window.__CX || {}).blocks || {}; const v = Array.from(svg.querySelectorAll('.e:not(.off)'));
            return { bloque: b, visibles: v.length, fuera: v.filter((e) => blocks[e.dataset.f] !== b || blocks[e.dataset.t] !== b).length };
        }, sel);
        R.arquitectura.filtro_bloque_entre_si = B;
        if (B.fuera) R.fallos.push(`El filtro por bloque «solo entre sí» deja conexiones de fuera: ${JSON.stringify(B)}.`);
        await pg.locator('#arq-conexiones .cxall').click();
        await pg.locator('#arq-conexiones .cxclear').click();
        await pg.waitForTimeout(150);
        revisarInicial(await pg.evaluate(JS_CX_INICIAL, sel), 'Tras restablecer filtros');
        await pg.locator('#arq-conexiones .cxall').click();
        const tip = await pg.evaluate((s) => {
            const e = document.querySelector(s + ' .e:not(.off) .ln'); if (!e) return null;
            e.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 300, clientY: 300 }));
            const t = document.querySelector('.cxtip'); return t && !t.hidden ? t.textContent.slice(0, 160) : null;
        }, sel);
        R.arquitectura.detalle_cursor = tip;
        if (!tip) R.fallos.push('Al pasar el cursor por una flecha no aparece su detalle.');
        const d0 = pg.locator(`details#arq-mod-${mid}`);
        await d0.locator(':scope > summary').click();
        await pg.waitForTimeout(300);
        await d0.screenshot({ path: join(cap, 'arq-modulo-1440.png') });
        R.capturas.push('arq-modulo-1440.png');
        await pg.locator('#arq-conexiones .btn-ampliar').click();
        await pg.waitForTimeout(500);
        const abierto = await pg.evaluate(() => document.querySelector('#dm-overlay').classList.contains('open') && !!document.querySelector('#dm-canvas svg'));
        R.arquitectura.ampliar = abierto;
        if (!abierto) {
            R.fallos.push('El botón Ampliar no abre el modal.');
        } else {
            await pg.screenshot({ path: join(cap, 'arq-ampliar-1440.png') });
            R.capturas.push('arq-ampliar-1440.png');
            await pg.keyboard.press('Escape');
        }
    }
    const mod = await pg.evaluate(() => {
        const p = Array.from(document.querySelectorAll('.page[data-page^=modulo-]')); const g = p.find((x) => x.querySelector('.gherkin-box'));
        return (g || p[0] || {}).id ? (g || p[0]).getAttribute('data-page') : null;
    });
    if (mod) {
        await irA(pg, mod, 600);
        await pg.screenshot({ path: join(cap, 'modulo-resumen-1440.png') });
        await pg.locator(`#page-${mod} .mv-btn[data-view='tecnica']`).click();
        await pg.waitForTimeout(300);
        await pg.screenshot({ path: join(cap, 'modulo-tecnica-1440.png') });
        R.capturas.push('modulo-resumen-1440.png', 'modulo-tecnica-1440.png');
    }
    const otra = claves.includes('conclusiones') ? 'conclusiones' : (claves.includes('arquitectura') ? 'arquitectura' : null);
    await revisarBarra(pg, R, cap, mod, otra);
    if (claves.includes('diagramas')) {
        await irA(pg, 'diagramas', 500);
        await pg.locator('#page-diagramas').screenshot({ path: join(cap, 'diagramas-1440.png') });
        R.capturas.push('diagramas-1440.png');
    }
    await ctx.close();
    ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ignoreHTTPSErrors: true });
    pg = await ctx.newPage();
    pg.on('console', (m) => { if (m.type() === 'error') consola.push('[390] ' + m.text()); });
    pg.on('pageerror', (e) => consola.push('[390] pageerror: ' + String(e)));
    await pg.goto(url);
    try {
        await pg.waitForLoadState('networkidle', { timeout: 20000 });
    } catch { /* la red lenta ya se avisó a 1440 */ }
    await pg.waitForTimeout(500);
    await pg.screenshot({ path: join(cap, 'panel-390.png') });
    const movil = {};
    for (const k of ['dashboard', mod, 'arquitectura', 'otros-modelo-datos', 'diagramas', 'usuarios-roles', 'catalogo', 'conclusiones'].filter((x) => x && claves.includes(x))) {
        await irA(pg, k, 500);
        movil[k] = await pg.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (movil[k] > 1) R.fallos.push(`A 390 px la página ${k} tiene scroll horizontal (${movil[k]} px).`);
        if (k === 'arquitectura') {
            await pg.screenshot({ path: join(cap, 'arquitectura-390.png') });
            R.capturas.push('arquitectura-390.png');
        }
    }
    R.scroll_390 = movil;
    await pg.locator('#hamburger').click();
    await pg.waitForTimeout(400);
    await pg.screenshot({ path: join(cap, 'menu-390.png') });
    R.logo_390 = await pg.evaluate(JS_LOGO);
    revisarLogo(R.logo_390, R, '390');
    R.capturas.push('panel-390.png', 'menu-390.png');
    await ctx.close();
    await nav.close();
    R.consola = consola.slice(0, 20);
    const reales = consola.filter((c) => !c.includes('net::ERR') && !c.includes('Failed to load resource'));
    if (reales.length) R.fallos.push(`${reales.length} errores de consola (p. ej. ${reales[0].slice(0, 140)}).`);
    if (red.length) R.avisos.push(`${red.length} peticiones fallidas (¿sin conexión?): ${JSON.stringify(red.slice(0, 2))}`);
    R.segundos = Math.round((Date.now() - t0) / 1000);
    writeFileSync(join(cap, 'verificacion.json'), JSON.stringify(R, null, 1), 'utf8');
    const resumenBarra = Object.fromEntries(Object.entries(R.barra ?? {}).filter(([k]) => ['total', 'repetidos', 'genericos', 'mono'].includes(k)));
    const resumen = Object.fromEntries(['secuencias', 'infra', 'infra_detalle', 'patrones', 'ampliar', 'scroll_390', 'buscador_resultados', 'anclas_rotas'].filter((k) => k in R).map((k) => [k, R[k]]));
    console.log(JSON.stringify({ ...resumen, barra: resumenBarra, conexiones_inicial: R.arquitectura?.conexiones_inicial }, null, 1));
    for (const f of R.avisos) console.log('AVISO:', f);
    for (const f of R.fallos) console.log('FALLO:', f);
    console.log(`Capturas y verificacion.json en ${cap} (${R.segundos} s). ${R.fallos.length ? R.fallos.length + ' fallos' : 'OK'}`);
    process.exit(R.fallos.length ? 1 : 0);
}

main().catch((e) => salir(String(e?.stack ?? e)));
