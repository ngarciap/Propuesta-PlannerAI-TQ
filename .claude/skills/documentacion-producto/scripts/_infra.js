'use strict';
// Solo hechos estructurales, nunca valores de variables ni secretos. Ninguna flecha ni caja lleva una etiqueta desnuda
// («HTTP», «API key», «despliega»): siempre qué + cómo, y cuándo si consta.
const path = require('path');
const U = require('./_comun');

const UMBRAL = 4; // de las 6 evidencias, además de las obligatorias
const ETIQ = { E1: 'ambientes (2 o más ramas o etapas con despliegue)', E2: 'pipeline de CI/CD', E3: 'alojamiento o servidor declarado (web server, contenedor, IaC)', E4: 'motor de base de datos', E5: 'sistemas externos', E6: 'componentes backend o frontend identificados' };

function plataformaRepo(remoto) {
  const r = String(remoto || '').toLowerCase();
  if (/dev\.azure\.com|visualstudio\.com/.test(r)) return 'Azure DevOps'; if (/github\.com/.test(r)) return 'GitHub'; if (/gitlab/.test(r)) return 'GitLab'; if (/bitbucket/.test(r)) return 'Bitbucket';
  return '';
}

const param = (b, k) => { const m = b.match(new RegExp('(?:^|\\n)[ \\t]*' + k + '[ \\t]*:[ \\t]*[\'"]?([^\'"\\n#]+?)[\'"]?[ \\t]*(?:#.*)?(?:\\n|$)')); return m ? m[1].trim() : ''; };
const rama = s => ((String(s).match(/refs\/heads\/(.+)$/) || [])[1] || String(s)).trim();
function analizarYaml(t) {
  const d = { ignorar: [], entorno: {}, grupos: {}, etapas: [], build: null };
  const exc = t.match(/paths:\s*\n\s*exclude:\s*\n((?:[ \t]*-[ \t]*[^\n]+\n?)+)/);
  if (exc) d.ignorar = [...exc[1].matchAll(/-[ \t]*['"]?([^'"\n]+?)['"]?[ \t]*(?:\n|$)/g)].map(m => m[1].trim()).filter(x => !/^(CI|\.azuredevops|\.github)(\/|$)/i.test(x) && !/\.ya?ml$/i.test(x));
  for (const m of t.matchAll(/refs\/heads\/([\w.\-\/]+)['"]\)\s*}}\s*:\s*\n\s*value\s*:\s*['"]([^'"]+)['"]/g)) d.entorno[m[1]] = m[2];
  for (const m of t.matchAll(/refs\/heads\/([\w.\-\/]+)['"]\)\s*}}\s*:\s*\n\s*-\s*group\s*:\s*['"]([^'"]+)['"]/g)) (d.grupos[m[1]] = d.grupos[m[1]] || []).push(m[2]);
  const vars = {}; for (const m of t.matchAll(/-\s*name\s*:\s*['"]?([\w.\-]+)['"]?\s*\n\s*value\s*:\s*['"]([^'"]+)['"]/g)) vars[m[1]] = m[2];
  const res = v => String(v || '').replace(/\$\(([\w.\-]+)\)/g, (x, k) => vars[k] || x);
  for (const b of t.split(/\n[ \t]*-[ \t]*template[ \t]*:/).slice(1)) {
    const plantilla = ((b.match(/^[ \t]*([^\s@\n]+)/) || [])[1] || '').replace(/^.*\//, '').replace(/\.ya?ml$/i, '');
    const etapa = param(b, 'stageRef');
    if (etapa) d.etapas.push({ etapa, descripcion: param(b, 'description'), head: rama(param(b, 'head')), dependeDe: param(b, 'dependsOn'), plantilla });
    else if (!d.build && /Application|Artifact_?name/i.test(b)) d.build = { plantilla, aplicacion: param(b, 'Application'), artefacto: res(param(b, 'Artifact_name')) };
  }
  // GitHub Actions: jobs con `environment:`.
  for (const m of t.matchAll(/\n[ \t]{2}([\w\-]+):[ \t]*\n((?:[ \t]{4,}[^\n]*\n?)+)/g)) {
    const env = param(m[2], 'environment'); if (!env) continue;
    const cond = (m[2].match(/refs\/heads\/([\w.\-\/]+)/) || [])[1] || '';
    d.etapas.push({ etapa: m[1], descripcion: param(m[2], 'name'), head: cond, dependeDe: param(m[2], 'needs'), plantilla: '', entorno: env });
  }
  return d;
}
function componenteDe(p, t, f) {
  const tx = t.toLowerCase();
  for (const [k, lista] of [['backend', f.backend || []], ['frontend', f.frontend || []]]) for (const x of lista) if (x.ruta && x.ruta !== '.' && new RegExp("(application|appname|projectname)\\s*:\\s*['\"]?[^\\n]*" + x.ruta.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(tx)) return k;
  const ign = (p.detalle.ignorar || []).join(' ').toLowerCase();
  if ((f.frontend || []).some(x => x.ruta && ign.includes(x.ruta.toLowerCase())) && !(f.backend || []).some(x => x.ruta && ign.includes(x.ruta.toLowerCase()))) return 'backend';
  if ((f.backend || []).some(x => x.ruta && ign.includes(x.ruta.toLowerCase())) && !(f.frontend || []).some(x => x.ruta && ign.includes(x.ruta.toLowerCase()))) return 'frontend';
  const n = path.posix.basename(p.archivo); return /back|api|server/i.test(n) ? 'backend' : /front|web|ui|client/i.test(n) ? 'frontend' : '';
}
function ambientesDetalle(pipelines, alojamiento) {
  const ramas = [...new Set(pipelines.flatMap(p => p.ramas))];
  return ramas.map(r => {
    const comps = pipelines.filter(p => p.ramas.includes(r)).map(p => { const d = p.detalle || {}; const et = (d.etapas || []).find(e => e.head === r) || {};
      return { componente: p.componente, archivo: p.archivo, pipeline: pipelines.indexOf(p), etapa: et.etapa || '', descripcion: et.descripcion || '', dependeDe: et.dependeDe || '', grupo: ((d.grupos || {})[r] || [])[0] || '', aloj: (alojamiento.find(x => x.componente === p.componente) || {}).tipo || '' }; });
    const entorno = pipelines.map(p => ((p.detalle || {}).entorno || {})[r]).find(Boolean) || (comps.length && pipelines.flatMap(p => (p.detalle.etapas || []).filter(e => e.head === r && e.entorno).map(e => e.entorno))[0]) || '';
    return { rama: r, entorno, etapa: comps.map(c => c.etapa).find(Boolean) || '', descripcion: comps.map(c => c.descripcion).find(Boolean) || '', componentes: comps };
  });
}

function evidencia(repo, f, a) {
  const ambientes = new Set(); const pipelines = []; const alojamiento = [];
  const pertenece = p => { for (const b of f.backend || []) if (b.ruta && (p === b.ruta || p.startsWith(b.ruta + '/'))) return 'backend'; for (const x of f.frontend || []) if (x.ruta && (p === x.ruta || p.startsWith(x.ruta + '/'))) return 'frontend'; return ''; };
  for (const p of f.despliegue || []) {
    const n = path.posix.basename(p); const t = U.leer(path.join(repo, p)); const comp = pertenece(p);
    if (/\.ya?ml$/i.test(n) || /Jenkinsfile/i.test(n)) {
      const plat = /\.github\/workflows/i.test(p) ? 'GitHub Actions' : /\.gitlab-ci/i.test(n) ? 'GitLab CI' : /Jenkinsfile/i.test(n) ? 'Jenkins' : /azure-pipelines|(^|\/)CI\//i.test(p) && /trigger:|stages:/.test(t) ? 'Azure Pipelines' : '';
      if (/docker-compose|compose\.ya?ml/i.test(n)) { alojamiento.push({ tipo: 'Contenedores (docker compose)', archivo: p, componente: comp }); continue; }
      if (/Chart\.yaml|k8s|kubernetes|helm/i.test(p)) { alojamiento.push({ tipo: 'Kubernetes o Helm', archivo: p, componente: comp }); continue; }
      const ramas = new Set([...t.matchAll(/refs\/heads\/([\w.\-]+)/g)].map(m => m[1]));
      const inc = t.match(/branches:\s*\n\s*include:\s*\n((?:\s+-\s+['"]?[\w.\-*/]+['"]?\s*\n?)+)/); if (inc) for (const m of inc[1].matchAll(/-\s+['"]?([\w.\-]+)['"]?/g)) ramas.add(m[1]);
      const lin = t.match(/branches:\s*\[([^\]]+)\]/); if (lin) for (const x of lin[1].split(',')) ramas.add(x.trim().replace(/['"]/g, ''));
      const etapas = new Set([...t.matchAll(/stageRef:\s*['"]([\w.\-]+)['"]/g)].map(m => m[1]));
      ramas.forEach(r => ambientes.add(r));
      if (/trigger:|stages:|jobs:|on:\s*\n|pipeline/i.test(t)) { const pl = { archivo: p, plataforma: plat, componente: comp, ramas: [...ramas], etapas: [...etapas], detalle: analizarYaml(t) }; if (!pl.componente) pl.componente = componenteDe(pl, t, f); pipelines.push(pl); }
    } else if (/web\.config/i.test(n)) alojamiento.push({ tipo: /iisnode/i.test(t) ? 'IIS con iisnode (aplicación Node.js)' : 'IIS (sitio web)', archivo: p, componente: comp });
    else if (/^Dockerfile/i.test(n)) alojamiento.push({ tipo: 'Contenedor Docker', archivo: p, componente: comp });
    else if (/\.bicep$|\.tf$|azuredeploy/i.test(n)) alojamiento.push({ tipo: 'Infraestructura como código', archivo: p, componente: comp });
    else if (/Procfile|app\.yaml|vercel\.json|netlify\.toml/i.test(n)) alojamiento.push({ tipo: 'Plataforma gestionada (' + n + ')', archivo: p, componente: comp });
  }
  const bd = (f.stack && f.stack.datos) || []; const externos = ((a && a.externos) || []).map(e => ({ id: e.id, nombre: e.nombre, tipo: e.tipo }));
  const componentes = { backend: (f.backend || []).map(b => ({ marco: b.marco, version: b.version })), frontend: (f.frontend || []).map(x => ({ marco: x.marco, version: x.version })) };
  const plataforma = plataformaRepo(f.git && f.git.remoto);
  const E = { E1: ambientes.size >= 2, E2: pipelines.length > 0, E3: alojamiento.length > 0, E4: bd.length > 0, E5: externos.length > 0, E6: componentes.backend.length + componentes.frontend.length > 0 };
  const puntaje = Object.values(E).filter(Boolean).length;
  const falta = Object.keys(E).filter(k => !E[k]).map(k => ETIQ[k]);
  const suficiente = E.E6 && (E.E4 || E.E3) && puntaje >= UMBRAL;
  const motivo = suficiente ? '' : 'solo hay constancia de ' + puntaje + ' de 6 elementos' + (E.E6 ? '' : ' y no se identificó ningún componente') + (E.E4 || E.E3 ? '' : ' ni base de datos ni alojamiento') + '; falta: ' + (falta.join(', ') || 'nada');
  return { plataforma, ambientes: [...ambientes], ambientesDetalle: ambientesDetalle(pipelines, alojamiento), pipelines, alojamiento, bd, externos, componentes, evidencias: E, puntaje, umbral: UMBRAL, total: 6, suficiente, falta, motivo };
}

// Mermaid: el texto va entre comillas para conservar tildes y signos; `<br/>` separa líneas.
const q = s => String(s == null ? '' : s).replace(/[&#<>"]/g, c => ({ '&': '#amp;', '#': '#35;', '<': '#lt;', '>': '#gt;', '"': '#quot;' }[c]));
function envolver(t, n = 38) {
  const out = []; let cur = '';
  for (const w of String(t).split(/\s+/).filter(Boolean)) { if (cur && (cur + ' ' + w).length > n) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) out.push(cur); return out;
}
const L = (...partes) => '"' + partes.flatMap(p => (p ? envolver(p) : [])).map(q).join('<br/>') + '"';
const sinParen = s => String(s || '').replace(/\s*\([^)]*\)/g, '').trim() || String(s || '');
const COMP = { backend: 'API', frontend: 'Frontend' };

function mermaidDespliegue(inf) {
  const out = ['flowchart LR']; const amb = inf.ambientesDetalle || [];
  out.push('  REP[' + L('Repositorio de código' + (inf.plataforma ? ' en ' + inf.plataforma : ''), inf.ambientes.length ? 'Ramas: ' + inf.ambientes.join(' · ') : '') + ']');
  inf.pipelines.forEach((p, i) => {
    const d = p.detalle || {}; const nombre = COMP[p.componente] ? 'Pipeline del ' + (p.componente === 'backend' ? 'API' : 'frontend') : 'Pipeline de CI/CD';
    const previas = [...new Set(d.etapas.map(e => e.dependeDe).filter(Boolean))];
    const pasos = [d.build ? '1) Compila ' + (d.build.aplicacion ? '«' + d.build.aplicacion + '»' : 'la aplicación') + (d.build.artefacto ? ' y genera el artefacto ' + d.build.artefacto : '') : '', (d.build ? '2) ' : '') + 'Despliega' + (d.etapas.length ? ' por etapas' + (previas.length ? ' (solo después de «' + previas.join('», «') + '»)' : '') + ': ' + d.etapas.map(e => e.etapa).join(' · ') : ' el artefacto')].filter(Boolean);
    out.push('  P' + i + '[' + L(nombre, path.posix.basename(p.archivo) + (p.plataforma ? ' · ' + p.plataforma : ''), ...pasos) + ']');
    out.push('  REP -->|' + L('Se ejecuta al subir cambios a: ' + p.ramas.join(', '), d.ignorar.length ? 'No se ejecuta por cambios solo en: ' + d.ignorar.join(', ') : '') + '| P' + i);
  });
  if (amb.length) {
    amb.forEach((e, i) => {
      // Título en una línea: Mermaid no reserva espacio para más. Sin recuadro exterior: su título se montaba sobre el del primer ambiente.
      out.push('  subgraph E' + i + '["' + q('Ambiente ' + (e.etapa || e.rama) + ' · rama ' + e.rama) + '"]');
      e.componentes.forEach((c, j) => out.push('    N' + i + '_' + j + '[' + L(COMP[c.componente] || 'Aplicación', e.entorno ? 'Entorno: ' + e.entorno : '', c.aloj ? 'Alojado en ' + sinParen(c.aloj) : '', c.grupo ? 'Variables: ' + c.grupo : '') + ']'));
      out.push('  end');
    });
    amb.forEach((e, i) => e.componentes.forEach((c, j) => out.push('  P' + c.pipeline + ' -->|' + L((c.etapa ? 'Etapa ' + c.etapa : 'Etapa de despliegue') + ' · solo si la rama es ' + e.rama) + '| N' + i + '_' + j)));
    amb.forEach((e, i) => out.push('  style E' + i + ' fill:#eef3fb,stroke:#0046AD,stroke-width:1.5px'));
  }
  return out.join('\n');
}

function mermaidEjecucion(inf, ctx) {
  const { a, integ } = ctx; const fe = inf.componentes.frontend[0], be = inf.componentes.backend[0]; const out = ['flowchart LR'];
  const aloj = t => sinParen(((inf.alojamiento.find(x => x.componente === t) || {}).tipo) || '');
  const b = a.backend; const pant = a.modulos.reduce((s, m) => s + m.paginas.length, 0);
  const marco = x => x.marco + (x.version ? ' ' + x.version : '');
  const idp = !!(a.frontend && a.frontend.idp); const jwks = /jwks/i.test(JSON.stringify(ctx.libs || []));
  if (fe) { out.push('  USR[' + L('Usuarios', 'Acceden desde el navegador') + ']'); out.push('  FE[' + L('Frontend', marco(fe) + (pant ? ' · ' + pant + ' pantallas' : ''), aloj('frontend') ? 'Alojado en ' + aloj('frontend') : '') + ']'); }
  if (be) out.push('  API[' + L('API', marco(be) + (b ? ' · ' + b.endpoints + ' endpoints' + (b.prefijo ? ' bajo /' + b.prefijo : '') : ''), aloj('backend') ? 'Alojado en ' + aloj('backend') : '') + ']');
  if (inf.bd.length && be) { const d = a.datos || {}; out.push('  BD[(' + L('Base de datos', inf.bd.join(' · '), [d.orm ? 'Acceso con ' + d.orm : '', d.tablas ? d.tablas.length + ' tablas' : ''].filter(Boolean).join(' · ')) + ')]'); }
  if (fe) out.push('  USR -->|' + L('HTTPS desde el navegador del usuario') + '| FE');
  if (fe && be) out.push('  FE -->|' + L((a.frontend && a.frontend.llamaApi) || 'HTTPS · JSON', 'Llama a los endpoints del API' + (b && b.prefijo ? ' (/' + b.prefijo + ')' : '')) + '| API');
  else if (!fe && be) out.push('  USR[' + L('Usuarios') + '] -->|' + L('HTTPS') + '| API');
  if (inf.bd.length && be) { const d = a.datos || {}; out.push('  API -->|' + L('Lee y escribe los datos del negocio', d.orm ? 'Con ' + d.orm : '', 'SQL sobre ' + (d.tablas ? d.tablas.length + ' tablas' : 'sus tablas')) + '| BD'); }
  if (idp && fe) { out.push('  IDP[' + L('Proveedor de identidad', 'Inicio de sesión corporativo (OIDC)') + ']'); out.push('  FE -->|' + L('Qué: inicio de sesión del usuario', 'Cómo: redirección OIDC; devuelve un token') + '| IDP'); if (be) out.push('  IDP -.->|' + L('Qué: claves públicas del proveedor', jwks ? 'Cómo: consulta JWKS' : 'Cómo: validación del token', 'Cuándo: para validar la firma del token de cada petición') + '| API'); }
  const ext = (integ || []).slice(0, 6);
  ext.forEach((e, i) => {
    out.push('  X' + i + '[' + L(sinParen(e.nombre), e.rol) + ']');
    const origen = be ? 'API' : 'USR'; let n = 0;
    for (const fl of e.flujos) {
      const etq = L(fl.que ? 'Qué: ' + fl.que : '', fl.como ? 'Cómo: ' + fl.como : '', fl.cuando ? 'Cuándo: ' + fl.cuando : '');
      const cb = /callback|webhook/i.test(fl.como || ''); n++;
      out.push(fl.sentido === 'sale' ? '  ' + origen + ' -->|' + etq + '| X' + i : '  X' + i + (cb ? ' -.->|' : ' -->|') + etq + '| ' + origen);
    }
  });
  out.push('  classDef ext stroke-dasharray: 4 4'); ext.forEach((e, i) => out.push('  class X' + i + ' ext'));
  return out.join('\n');
}

module.exports = { evidencia, mermaidDespliegue, mermaidEjecucion, UMBRAL, ETIQ };
