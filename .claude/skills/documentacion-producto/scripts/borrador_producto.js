#!/usr/bin/env node
'use strict';
const path = require('path');
const { execFileSync } = require('child_process');
const U = require('./_comun');
const AREAS = require('./_areas');

const AYUDA = `
borrador_producto.js — Redacta el borrador de <salida>/PRODUCT.md desde <salida>/datos/ (corre antes generar_reporte.js).
Escribe lo que el repositorio ya sabe (secciones 2 ficha con ADO, 3 roles, 4 matriz de acceso, 6 catálogo, 9 ambientes,
10 MER, 11 matriz de APIs con request y response del OpenAPI) y deja [SIN DATO EN REPO: …] en lo que exige criterio.
Si PRODUCT.md ya existe, escribe PRODUCT.borrador.md y conserva el original.
Uso:  node scripts/borrador_producto.js --salida <carpeta> [--repo <raíz del proyecto>]
`;

const SIN = (que, quien) => `[SIN DATO EN REPO: ${que} · ${quien}]`;
const celda = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const fila = arr => '| ' + arr.map(celda).join(' | ') + ' |';
const tabla = (cab, filas) => [fila(cab), '|' + cab.map(() => '---').join('|') + '|', ...filas.map(fila)].join('\n');
const bloque = (tipo, id, cuerpo) => `<!-- ${tipo}:INICIO ${id} -->\n${cuerpo.trim()}\n<!-- ${tipo}:FIN ${id} -->`;
const pill = n => '<span class="pill">' + n + '</span>';
const cod = s => '`' + s + '`';
const mayuscula = s => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
const anclaApi = e => 'api-' + U.slug(e.metodo + ' ' + e.ruta);
const normRuta = r => String(r || '').replace(/[?#].*$/, '').replace(/\/+$/, '') || '/';
const SENSIBLE = /(PASS|PWD|SECRET|KEY|TOKEN|CONNECTION|PEPPER)/;
const NC = 'No consta en el repositorio';

function git(repo, ...a) { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 20000 }).trim(); } catch (e) { return ''; } }

function contrato(openapi, e) {
  const op = ((openapi.paths || {})[e.ruta] || {})[e.metodo.toLowerCase()] || null;
  const esquemas = (openapi.components || {}).schemas || {};
  const nombreRef = s => (s && s.$ref ? s.$ref.split('/').pop() : '');
  const resolver = s => (s && s.$ref ? esquemas[nombreRef(s)] || {} : s || {});
  const tipo = s => {
    if (!s || !Object.keys(s).length) return 'cualquiera';
    if (s.$ref) return nombreRef(s);
    if (s.anyOf || s.oneOf) return (s.anyOf || s.oneOf).map(tipo).join(' | ');
    if (s.type === 'array') return 'array<' + tipo(s.items) + '>';
    if (s.type === 'string' && (s.format === 'binary' || s.contentMediaType)) return 'archivo';
    if (s.type === 'object' && s.additionalProperties) return 'objeto<' + tipo(s.additionalProperties === true ? {} : s.additionalProperties) + '>';
    return (s.type || 'cualquiera') + (s.format && s.type === 'string' ? ' (' + s.format + ')' : '');
  };
  const validaciones = s0 => {
    const s = s0 && (s0.anyOf || s0.oneOf) ? (s0.anyOf || s0.oneOf).find(x => x.type !== 'null') || s0 : s0 || {};
    const v = [];
    for (const [k, l] of [['minLength', 'longitud mínima'], ['maxLength', 'longitud máxima'], ['minimum', 'mínimo'], ['maximum', 'máximo'], ['exclusiveMinimum', 'mayor que'], ['exclusiveMaximum', 'menor que'], ['multipleOf', 'múltiplo de'], ['minItems', 'mínimo de elementos'], ['maxItems', 'máximo de elementos']]) if (s[k] !== undefined) v.push(l + ' ' + s[k]);
    if (s.pattern) v.push('patrón `' + s.pattern + '`');
    if (Array.isArray(s.enum)) v.push('valores: ' + s.enum.join(', '));
    return v.join(', ') || '—';
  };
  const campos = (s, donde, requeridos) => Object.entries(s.properties || {}).map(([n, p]) => [n, donde, cod(tipo(p)), (requeridos || []).includes(n) ? 'Sí' : 'No', validaciones(p)]);
  const filas = [];
  if (!op) return { op: null, filas, respuesta: 'El endpoint no aparece en el OpenAPI de la aplicación.', exito: e.metodo === 'POST' ? '201' : '200', esquema: [] };
  const DONDE = { path: 'ruta', query: 'query', header: 'cabecera', cookie: 'cookie' };
  for (const p of op.parameters || []) filas.push([p.name, DONDE[p.in] || p.in, cod(tipo(p.schema)), p.required ? 'Sí' : 'No', validaciones(p.schema)]);
  for (const [ct, c] of Object.entries((op.requestBody || {}).content || {})) {
    const s = resolver(c.schema); const donde = /multipart|form/.test(ct) ? 'formulario (multipart)' : 'cuerpo';
    if (s.properties) filas.push(...campos(s, donde, s.required).map(r => (r[2] === '`archivo`' ? [r[0], 'archivo (multipart)', ...r.slice(2)] : r)));
    else filas.push(['(cuerpo)', donde, cod(tipo(c.schema)), op.requestBody.required ? 'Sí' : 'No', '—']);
  }
  const exito = Object.keys(op.responses || {}).find(k => /^2/.test(k)) || '200';
  const sch = ((((op.responses || {})[exito] || {}).content || {})['application/json'] || {}).schema;
  let respuesta = 'El endpoint no declara esquema de respuesta (`response_model`).'; let esquema = [];
  if (sch && Object.keys(sch).length) {
    const raiz = nombreRef(sch); const r = resolver(sch);
    const envuelto = /^ApiResponse/.test(raiz) && r.properties && r.properties.data;
    const dato = envuelto ? r.properties.data : sch;
    const interno = (dato.anyOf || []).find(x => x.$ref || x.type === 'array') || dato;
    const objetivo = interno.type === 'array' ? interno.items : interno;
    const nombre = nombreRef(objetivo) || tipo(objetivo);
    respuesta = (envuelto ? 'Envuelta en `ApiResponse` {`success`, `data`, `message`, `errors`}; `data` es ' : 'Esquema ') + cod(interno.type === 'array' ? 'array<' + nombre + '>' : nombre) + '.';
    const def = resolver(objetivo); if (def.properties) esquema = Object.entries(def.properties).map(([n, p]) => [n, cod(tipo(p)), (def.required || []).includes(n) ? 'Sí' : 'No']);
  }
  return { op, filas, respuesta, exito, esquema };
}

function borrador(o) {
  const salida = path.resolve(o.salida || 'Recursos/Documentacion/Producto'); const D = path.join(salida, 'datos');
  const f = U.leerJson(path.join(D, 'fuentes.json'), null); if (!f) U.salir('No existe ' + path.join(D, 'fuentes.json') + '. Corre antes generar_reporte.js --repo <proyecto> --salida ' + salida);
  const repo = path.resolve(o.repo || f.raizRepo || '.');
  const s = U.leerJson(path.join(D, 'specs.json'), null); if (!s) U.salir('No existe ' + path.join(D, 'specs.json') + '. Corre antes generar_reporte.js.');
  const a = U.leerJson(path.join(D, 'arquitectura.json'), null); const api = U.leerJson(path.join(D, 'api.json'), null);
  const inf = U.leerJson(path.join(D, 'infra.json'), null); const AJ = U.leerJson(o.ajustes ? path.resolve(o.ajustes) : path.join(salida, 'ajustes.json'), {});
  const C = U.leerJson(path.join(salida, 'contenido.json'), {}); const CM = C.modulos || {};
  const { areas } = AREAS.calcular(s, AJ);
  const nombreArea = ar => (CM[ar.id] && CM[ar.id].nombre) || ar.nombre;
  const areaDeCap = {}; for (const ar of areas) for (const id of ar.capacidades) areaDeCap[id] = ar;
  const capDe = id => s.capacidades.find(c => c.id === id);
  const modDe = id => s.modelos.find(m => m.id === id);
  const funcs = s.capacidades.flatMap(c => c.funcs); const inds = s.modelos.flatMap(m => m.inds);
  const back = (f.backend || [])[0]; const front = (f.frontend || [])[0];
  const modulosDeCap = id => (a ? a.modulos.filter(m => m.capacidades.some(c => c.id === id)) : []);
  const capsDeModulo = id => (a ? (a.modulos.find(m => m.id === id) || { capacidades: [] }).capacidades.map(c => c.id) : []);
  const eps = a ? a.modulos.flatMap(m => m.controladores.flatMap(c => c.endpoints.map(e => ({ ...e, archivo: c.archivo, modulo: m }))))
    .concat(((a.backend || {}).comunes || []).flatMap(c => c.endpoints.map(e => ({ ...e, archivo: c.archivo, modulo: null })))) : [];
  const tablas = a ? a.datos.tablas : [];
  const proyecto = (AJ.proyecto && AJ.proyecto.nombre) || (C.proyecto && C.proyecto.nombre) || f.proyecto.nombre;
  const hoy = new Date().toISOString().slice(0, 10);
  const conAdo = v => /\d{3,}/.test(String(v || ''));
  const accesoDe = e => ((e.guards || []).includes('apikey') ? 'clave' : e.publico ? 'publico' : e.roles ? 'permiso' : 'sesion');
  const out = [`# PRODUCT — ${proyecto}`, '', '> **Uso interno.** Documento de producto para Soporte y Operaciones, derivado del repositorio (`' + s.fuente + '`, código, documentación y git) el ' + hoy + '.'];

  const porTipo = {}; for (const c of s.capacidades) porTipo[c.tipo || 'sin tipo'] = (porTipo[c.tipo || 'sin tipo'] || 0) + 1;
  out.push('', bloque('AUTO', 's1-resumen', `## 1. Resumen ejecutivo

${SIN('qué es el sistema, qué pregunta de negocio responde y qué procesos soporta, en 3 o 4 párrafos', 'objetivos de los MOD y PAN de la especificación')}

${tabla(['Dato', 'Cifra'], [['Módulos de negocio (MOD)', areas.length], ['Pantallas y procesos (PAN)', s.capacidades.length + ' (' + Object.entries(porTipo).map(([k, v]) => v + ' ' + k).join(' · ') + ')'],
    ['Secciones funcionales', funcs.length], ['Indicadores (IND)', inds.length], ['Integraciones (INT)', s.integraciones.length], ['Endpoints del backend', eps.length + ' (' + eps.filter(e => e.publico).length + ' públicos)'], ['Tablas', tablas.length]])}

> [!NOTE]
> **Estado del informe:** ${s.capacidades.filter(c => conAdo(c.ado)).length} de ${s.capacidades.length} PAN con Feature de ADO registrado en la especificación${s.capacidades.some(c => !conAdo(c.ado)) ? ' (el resto figura como `pendiente`)' : ''}.`));

  const remoto = U.remotoLimpio(f.git && f.git.remoto); const ADO = U.datosAdo(f.git && f.git.remoto, AJ, s.configuracion.ado);
  const v = x => (x ? cod(x) : NC);
  out.push('', bloque('AUTO', 's2-ficha', `## 2. Ficha técnica y trazabilidad ADO

${tabla(['Campo', 'Valor'], [
    ['Organización', v(ADO.organizacion)], ['Proyecto', v(ADO.proyecto)], ['Area Path', v(ADO.areaPath)], ['Epic del producto', ADO.epic ? (conAdo(ADO.epic) ? '<span class="wid-badge">' + ADO.epic + '</span>' : cod(ADO.epic)) : NC],
    ['Sincronización con ADO', ADO.modo ? cod(ADO.modo) + ' (especificaciones/README.md → ado.modo)' : NC], ['Team', v(ADO.team)], ['Proceso', v(ADO.proceso)],
    ['Composición', s.modelos.length + ' MOD · ' + s.capacidades.length + ' PAN · ' + funcs.length + ' secciones · ' + inds.length + ' IND (según `' + s.fuente + '`)'],
    ['Última lectura de ADO', ADO.ultimaLectura || NC], ...(ADO.fuente ? [['Fuente de los datos de ADO', ADO.fuente]] : []),
    ['Repositorio', remoto ? cod(remoto) : 'sin remoto git'], ['Rama y commit de generación', (f.git && f.git.rama ? cod(f.git.rama) : '—') + (f.git && f.git.commit ? ' · ' + cod(f.git.commit.hash) + ' (' + f.git.commit.fecha + ')' : '')],
    ['Fecha de generación', hoy],
  ])}

Cada pantalla, sección e indicador del catálogo lleva el Work Item que registra la especificación: \`ado:\` en el frontmatter del PAN o del MOD (Feature) y la línea **ADO** de cada sección o indicador (User Story). \`pendiente\` significa que aún no lo tiene. Este informe no consulta ni modifica Azure DevOps.`));

  const NL = '\n';
  const rolesArch = front ? U.recorrer(path.join(repo, front.src), n => /^roles\.(t|j)sx?$/i.test(n), { max: 5 })[0] : null;
  const rolesDecl = rolesArch ? [...U.leer(rolesArch).matchAll(/^\s*([A-Z][A-Z0-9_]*)\s*:\s*['"`]([^'"`]+)['"`]/gm)].map(m => [m[1], m[2]]) : [];
  const alcance = (k, claim) => {
    const etiquetas = [String(claim).split('.').pop(), U.legible(k)].map(x => U.sinTildes(x).toLowerCase());
    const pans = s.capacidades.filter(c => c.actores.some(r => etiquetas.includes(U.sinTildes(r).toLowerCase())));
    return pans.length ? 'Pantallas y procesos: ' + pans.map(c => c.id + ' ' + c.nombre).join(', ') : SIN('alcance funcional del rol ' + k, 'roles de los PAN en la especificación');
  };
  let s3 = rolesDecl.length
    ? 'Roles declarados en `' + U.rel(repo, rolesArch) + '`:' + NL + NL + tabla(['Rol (etiqueta)', 'Nombre técnico (claim)', 'Alcance funcional'], rolesDecl.map(([k, c]) => [pill(U.legible(k)), cod(c), alcance(k, c)]))
    : SIN('tabla Rol (etiqueta) · Claim técnico · Alcance funcional', 'roles del frontend (src/auth/roles.ts) y PAN');
  if (rolesDecl.some(([, c]) => /NombreProyecto/.test(c))) s3 += NL + NL + '> [!WARNING]' + NL + '> Los claims siguen con el marcador `NombreProyecto` de la plantilla: con la autenticación activa, ningún usuario real traería esos roles y vería «Acceso denegado».';
  const filasSF = s.modelos.filter(m => m.campos['Seguridad de fila']).map(m => [m.id + ' ' + m.nombre, m.campos['Seguridad de fila']]);
  if (filasSF.length) s3 += NL + NL + '### Seguridad de fila' + NL + NL + tabla(['Modelo', 'Regla'], filasSF);
  out.push('', bloque('AUTO', 's3-roles', '## 3. Roles de seguridad' + NL + NL + s3));

  const paginas = a ? a.modulos.flatMap(m => m.paginas) : [];
  const rolesPan = [...new Set(s.capacidades.flatMap(c => c.actores))];
  const matriz = ['## 4. Matriz de acceso por pantalla y proceso', '', '> [!CAUTION]', '> **Las marcas ✓ son visibilidad de interfaz** (los `roles` de cada PAN). El servidor solo controla el rol donde la columna Servidor muestra una dependencia de rol; en el resto exige sesión o es público.'];
  for (const ar of areas) {
    matriz.push('', '### ' + nombreArea(ar), '', tabla(['Pantalla o proceso', 'Ruta', ...rolesPan, 'Interfaz', 'Servidor'], ar.capacidades.map(capDe).filter(Boolean).map(c => {
      const pg = paginas.find(p => normRuta(p.ruta) === normRuta(c.ruta));
      const interfaz = !pg ? 'Ruta no enrutada en el frontend' : pg.roles ? 'RequireRol: ' + cod(pg.roles) : 'Sin rol en la ruta';
      const misEps = eps.filter(e => e.modulo && modulosDeCap(c.id).some(m => m.id === e.modulo.id));
      const roles = [...new Set(misEps.map(e => e.roles).filter(Boolean))];
      const servidor = !misEps.length ? '—' : roles.length ? 'Rol: ' + roles.map(cod).join(', ') + (roles.length && misEps.some(e => !e.roles) ? ' (en ' + misEps.filter(e => e.roles).length + ' de ' + misEps.length + ' endpoints)' : '') : misEps.every(e => e.publico) ? 'Público' : 'Solo sesión';
      return [c.id + ' ' + c.nombre, c.ruta ? cod(c.ruta) : '—', ...rolesPan.map(r => (c.actores.includes(r) ? '✓' : '—')), interfaz, servidor];
    })));
  }
  out.push('', bloque('AUTO', 's4-matriz-acceso', matriz.join('\n')));

  const seg = (a && a.backend && a.backend.seguridad) || {};
  const lect = eps.filter(e => e.metodo === 'GET'), escr = eps.filter(e => e.metodo !== 'GET');
  const pct = (l, k) => (l.length ? Math.round(100 * l.filter(e => accesoDe(e) === k).length / l.length) : 0);
  const reqRol = front && U.recorrer(path.join(repo, front.src), n => /^RequireRol\.(t|j)sx$/.test(n), { max: 1 }).length;
  const menuRoles = front && U.recorrer(path.join(repo, front.src), n => /^menuItems\.(t|j)sx?$/.test(n), { max: 1 }).some(p => /\broles\s*:/.test(U.leer(p)));
  const vars = ((api && api.config && api.config.clases) || []).flatMap(c => c.variables);
  const capas = [];
  capas.push('- **Interfaz:** ' + [reqRol ? '`RequireRol` envuelve las rutas restringidas' : '', menuRoles ? 'los ítems del menú declaran `roles`' : ''].filter(Boolean).join(' y ') + (reqRol || menuRoles ? '; deciden qué se pinta, no quién puede llamar al API.' : SIN('cómo restringe la interfaz las pantallas por rol', 'App.tsx y menú')));
  capas.push('- **Servidor:** ' + ((seg.dependencias || []).length ? 'dependencias de seguridad de FastAPI por endpoint: ' + seg.dependencias.map(cod).join(', ') + '.' : 'ningún endpoint declara dependencias de seguridad.') + ' ' + (eps.some(e => e.roles) ? 'La dependencia de rol rechaza con 403 a quien no tiene el rol.' : 'Ningún endpoint exige un rol: el servidor solo verifica la sesión.'));
  if (vars.some(x => /AUTH_DISABLED_ROLES$/.test(x))) capas.push('- Con la autenticación desactivada, `' + vars.find(x => /AUTH_DISABLED_ROLES$/.test(x)) + '` simula los roles del usuario en el API para pruebas locales.');
  const rg = s.reglas_generales;
  const s5 = ['## 5. Reglas generales de autorización', '', '### Doble capa', '', ...capas, '', '### Patrón del backend', '',
    '- **Lectura** (GET): ' + lect.length + ' endpoints; ' + pct(lect, 'sesion') + ' % exige solo sesión y ' + pct(lect, 'permiso') + ' % además un rol.',
    '- **Escritura** (POST, PUT, PATCH, DELETE): ' + escr.length + ' endpoints; ' + pct(escr, 'permiso') + ' % exige un rol además de la sesión y ' + pct(escr, 'sesion') + ' % solo sesión.',
    '- Públicos sin credencial: ' + eps.filter(e => accesoDe(e) === 'publico').length + '; con clave de integración: ' + eps.filter(e => accesoDe(e) === 'clave').length + '. El detalle por endpoint está en la columna Acceso de la matriz de APIs.',
    '', '### Filtros adicionales sobre el rol', '', filasSF.length ? 'La seguridad de fila de cada modelo está en Roles de seguridad; ' + filasSF.map(([m, r]) => m + ': ' + r).join(' · ') : SIN('filtros que operan además del rol (seguridad de fila, visión por responsable…)', 'campo «Seguridad de fila» de los MOD y servicios del backend'),
    '', '### Operaciones que disparan procesos externos', '', s.integraciones.length ? tabla(['Integración', 'Tipo', 'Qué hace', 'Cuándo', 'Si falla'], s.integraciones.map(i => [i.id + ' ' + i.nombre, i.tipo || '—', i.campos['Qué hace'] || '—', i.campos['Cuándo'] || '—', i.campos['Si falla'] || '—'])) : 'La especificación no registra integraciones (`integraciones.md`).'];
  if (rg.length) s5.push('', '### Reglas generales de la especificación', '', tabla(['ID', 'Estado', 'Regla', 'Técnica'], rg.map(r => [r.id, r.nombre || '—', r.texto, r.tecnica ? 'Sí' : 'No'])));
  out.push('', bloque('AUTO', 's5-reglas', s5.join('\n')));

  const cat = ['## 6. Catálogo de pantallas y procesos', '', 'Por módulo de negocio (MOD) y pantalla o proceso (PAN). La columna ADO trae el Work Item de la sección cuando la especificación lo registra (línea **ADO**) y, si no, el Feature del PAN (`ado:`); `pendiente` significa que aún no lo tiene.'];
  for (const ar of areas) {
    cat.push('', `### ${nombreArea(ar)} {#catalogo-${ar.slug}}`);
    for (const c of ar.capacidades.map(capDe).filter(Boolean)) {
      const meta = [c.actores.slice(0, 4).map(pill).join(' '), c.tipo, 'Feature ' + (c.ado || 'pendiente'), c.funcs.length + (c.funcs.length === 1 ? ' sección' : ' secciones')].filter(Boolean).join(' · ');
      cat.push('', '<details>', `<summary>${(c.id + ' — ' + c.nombre).replace(/[<>]/g, '')} <span class="summary-right">${meta}</span></summary>`, '',
        tabla(['ADO', 'Sección', 'Resumen'], c.funcs.map(fn => [fn.ado || c.ado || 'pendiente', fn.id + ' — ' + fn.nombre, mayuscula(U.indicativo(U.primerasFrases(fn.descripcion, 1, 100000))) || '—'])), '', '</details>');
    }
    const misInds = (ar.modelos || []).map(modDe).filter(Boolean).flatMap(m => m.inds.map(i => ({ ...i, mod: m })));
    if (misInds.length) cat.push('', '<details>', `<summary>Indicadores <span class="summary-right">${misInds.length} IND</span></summary>`, '',
      tabla(['ADO', 'Indicador', 'Definición'], misInds.map(i => [i.ado || 'pendiente', i.id + ' — ' + i.nombre, i.campos['Definición'] || '—'])), '', '</details>');
  }
  out.push('', bloque('AUTO', 's6-catalogo', cat.join('\n')));

  const nSiFalla = funcs.reduce((x, fn) => x + fn.siFalla.length, 0); const nConc = inds.reduce((x, i) => x + i.cv.filter(cv => /concilia/.test(cv.clase || '')).length, 0);
  out.push('', bloque('CURADO', 's7-guia-soporte', `## 7. Guía rápida para Soporte — CURADO

${SIN('mínimo 10 casos que un usuario vive o pregunta, en su lenguaje: síntoma → diagnóstico → resolución → a quién escalar (si consta) → fuente. Semillas: «la cifra no cuadra» (' + nConc + ' CV de conciliación), «no veo datos de ayer» (frecuencia de los MOD, FECHA_CARGUE e INT), «no veo la pantalla» (roles y matriz de acceso), «el cargue fue rechazado» (' + nSiFalla + ' puntos «Si falla» y sus RN) y «lo que no hace»', 'especificación, mensajes del sistema y equipo de Soporte (references/estructura-informe.md, sección 7)')}`));
  const siglas = [['ADO', 'Azure DevOps', 'Origen de los Work Items del catálogo'], ['API', 'Interfaz de programación de aplicaciones', 'Backend FastAPI'], ['CA', 'Criterio de aceptación', 'Comportamiento verificable de un PAN (CA-NN-MM)'],
    ['CV', 'Caso de verificación', 'Cifra verificable de un indicador (CV-NN-MM)'], ['IND', 'Indicador', 'Definición de negocio de una cifra (IND-NN)'], ['INT', 'Integración', 'Carga o intercambio con otro sistema (INT-NN)'],
    ['JWT', 'Token de sesión firmado', 'Credencial que exige el API'], ['MOD', 'Modelo de datos', 'Área de negocio y sus indicadores (MOD-NN)'], ['PAN', 'Pantalla o proceso', 'Unidad del catálogo (PAN-NN)'], ['RN', 'Regla de negocio', 'Regla de una pantalla o transversal (RN-NN)']];
  const glos = Object.entries(s.glosario || {});
  out.push('', bloque('CURADO', 's8-diccionario', `## 8. Diccionario de siglas y abreviaturas — CURADO

${tabla(['Sigla', 'Significado', 'En este documento'], siglas)}

${glos.length ? '### Glosario del negocio\n\n' + tabla(['Término', 'Significado'], glos.map(([k, x]) => [k, String(x).replace(/\.$/, '')])) : SIN('siglas y términos del negocio', 'glosario de especificaciones/README.md')}`));

  const leerArch = p => U.leer(path.join(repo, p));
  const det = (inf && inf.ambientesDetalle) || []; const pipes = (inf && inf.pipelines) || [];
  const s9 = ['## 9. Acceso a ambientes y puesta en marcha'];
  s9.push('', '### URLs de los ambientes', '', det.length ? tabla(['Ambiente', 'Rama', 'Etapa', 'URL'], det.map(e => [e.entorno ? pill(e.entorno) : '—', e.rama ? cod(e.rama) : '—', e.etapa || '—', NC])) : 'Los pipelines del repositorio no declaran ambientes.');
  const docsBack = back ? [path.join(back.ruta, 'README.md'), path.join(back.ruta, 'Documentacion.md'), 'AGENTS.md', 'CLAUDE.md', 'README.md'] : [];
  const uvicorn = docsBack.map(p => [p, (leerArch(p).match(/uvicorn\s+main:app[^\n`]*/) || [])[0]]).find(x => x[1]);
  const puertos = [];
  if (back && uvicorn && /--port\s+(\d{2,5})/.test(uvicorn[1])) puertos.push(['Backend en desarrollo local (' + cod(back.ruta) + ')', uvicorn[1].match(/--port\s+(\d{2,5})/)[1], 'Comando `' + uvicorn[1].trim() + '` documentado en `' + uvicorn[0] + '`' + (vars.includes('BE_PORT') ? '; `BE_PORT` en la configuración del API' : '')]);
  if (front) {
    const vc = leerArch(path.join(front.ruta, 'vite.config.ts')) || leerArch(path.join(front.ruta, 'vite.config.js'));
    const pm = (vc.match(/server\s*:\s*\{[^}]*?port\s*:\s*(\d{2,5})/) || [])[1]; const pv = (vc.match(/preview\s*:\s*\{[^}]*?port\s*:\s*(\d{2,5})/) || [])[1];
    if (pm) puertos.push(['Frontend en desarrollo local (' + cod(front.ruta) + ')', pm, 'Puerto del servidor de desarrollo en `vite.config`' + (/proxy/.test(vc) ? ', con proxy de `/api` al backend' : '')]);
    if (pv) puertos.push(['Previsualización del build (' + cod(front.ruta) + ')', pv, 'Puerto de `vite preview`']);
    const pw = leerArch(path.join(front.ruta, 'playwright.config.ts')) || leerArch(path.join(front.ruta, 'playwright.config.js'));
    const pp = (pw.match(/localhost:(\d{2,5})/) || [])[1]; if (pp) puertos.push(['Pruebas end-to-end (Playwright, ' + cod(front.ruta) + ')', pp, 'URL base de las pruebas en `playwright.config`']);
  }
  s9.push('', '### Puertos', '', puertos.length ? tabla(['Componente', 'Puerto', 'Detalle'], puertos) : 'El repositorio no documenta puertos.');
  const motor = (f.stack.datos || []).join(', ') || 'no declarado';
  const dbVar = suf => vars.find(x => /_DB_/.test(x) && new RegExp('_(' + suf + ')$').test(x));
  const grupoDe = (rama, comp) => { const p = pipes.find(x => x.componente === comp); const g = p && p.detalle && p.detalle.grupos && p.detalle.grupos[rama]; return g && g.length ? g.map(cod).join(', ') : ''; };
  const filasDb = [];
  if (dbVar('HOST')) filasDb.push([pill('Desarrollo local'), ...[dbVar('HOST'), dbVar('PORT'), dbVar('NAME|DATABASE'), dbVar('USER')].map(x => (x ? cod(x) : '—')), '🔒 ' + (dbVar('PASS|PASSWORD|PWD') ? cod(dbVar('PASS|PASSWORD|PWD')) : '') + ' — no se documenta aquí']);
  for (const e of det) { const g = grupoDe(e.rama, 'backend'); filasDb.push([pill(e.entorno || e.rama), g ? 'Variable Group ' + g + ' (acceso restringido)' : NC, '—', '—', '—', '🔒']); }
  s9.push('', '### Base de datos', '', 'Motor: ' + motor + (f.stack.orm.length ? ', con ' + f.stack.orm.join(', ') : '') + (f.migraciones.herramienta ? ' y migraciones de ' + f.migraciones.herramienta + ' (' + f.migraciones.archivos.length + ' revisiones)' : '') + '. En local, cada dato se toma de la variable indicada; en los ambientes desplegados, del Variable Group del ambiente.', '',
    filasDb.length ? tabla(['Ambiente', 'Servidor', 'Puerto', 'Base de datos', 'Usuario', 'Contraseña'], filasDb) : NC, '', '> [!WARNING]', '> Nota de seguridad: este informe no documenta contraseñas ni cadenas de conexión; se solicitan por el canal autorizado o se consultan en el Variable Group del ambiente, y nunca se copian en correos, chats ni documentos.');
  const pyver = back ? [path.join(back.ruta, '.python-version'), '.python-version'].map(leerArch).find(Boolean) : '';
  const req = [];
  if (back) req.push(['Backend (' + cod(back.ruta) + ')', f.stack.backend.join(' + ') + (pyver ? ' · Python ' + pyver.trim() : '') + ' · dependencias en ' + ['requirements.in', 'requirements.txt'].filter(n => U.existe(path.join(repo, back.ruta, n))).map(cod).join(' y ')]);
  if (front) { const pj = U.leerJson(path.join(repo, front.ruta, 'package.json'), {}); req.push(['Frontend (' + cod(front.ruta) + ')', f.stack.frontend.join(' + ') + (pj.engines && pj.engines.node ? ' · Node.js ' + pj.engines.node : '')]); }
  s9.push('', '### Requisitos de software para montar el ambiente local', '', req.length ? tabla(['Componente', 'Tecnología (de los manifiestos)'], req) : NC, '', [back && !pyver ? 'El repositorio no fija la versión de Python (`.python-version`).' : '', front && !(U.leerJson(path.join(repo, front.ruta, 'package.json'), {}).engines || {}).node ? 'El `package.json` no declara la versión de Node.js (`engines`).' : ''].filter(Boolean).join(' '));
  const envVersionado = ruta => git(repo, 'ls-files', '--', path.posix.join(ruta.replace(/\\/g, '/'), '.env')) !== '';
  const comps = [back && { ...back, tipo: 'Backend' }, front && { ...front, tipo: 'Frontend' }].filter(Boolean);
  const conEnv = comps.filter(b => envVersionado(b.ruta)).map(b => cod(b.ruta));
  s9.push('', '### Variables de entorno requeridas', '', (conEnv.length ? conEnv.join(' y ') + (conEnv.length > 1 ? ' traen' : ' trae') + ' un `.env` versionado con marcadores `#{VARIABLE}#` que el pipeline reemplaza en cada ambiente: **no se edita**. En un equipo local los valores van en `.env.local`, que git ignora. ' : '') +
    'Los nombres del backend salen de la clase de configuración del API (' + cod((api && api.config && api.config.archivo) || 'core/config.py') + ') y los del frontend de `import.meta.env`; nunca se citan sus valores. Las marcadas con 🔒 son sensibles.');
  const TEMAS = [[/^(USE|MOCK|DATA|PARQUET|FUENTE)$/, 'Fuente de datos'], [/^(AUTH|JWT|JWKS|TOKEN|SESSION|LOGIN)$/, 'Autenticación y sesión'], [/^(OIDC|SSO|IDP)$/, 'OIDC'],
    [/^(DB|DATABASE|SQL|MSSQL)$/, 'Base de datos'], [/^(PORT|HOST|CORS|URL|BASE|ORIGIN|SERVER)$/, 'Servidor / CORS'], [/^(SMTP|MAIL|EMAIL|CORREO)$/, 'Correo (SMTP)'],
    [/^(LOG|LOGS|LOGGING)$/, 'Logs'], [/^(API)$/, 'API'], [/^(AMBIENTE|ENV|ENVIRONMENT|STAGE)$/, 'Ambiente'], [/^(RATE|LIMITE)$/, 'Límites'], [/^(AIRFLOW|INTEGRACION|ERP|WEBHOOK)$/, 'Integraciones y procesos']];
  const temaDe = n => { const ps = n.split('_'); const k = (ps.length > 2 || /^(BE|VITE|APP)$/.test(ps[0]) ? ps[1] : ps[0]) || ps[0]; const m = TEMAS.find(([rx]) => rx.test(k)); return m ? m[1] : U.legible(k.toLowerCase()); };
  const authOff = [];
  const varsFront = front ? [...new Set(U.recorrer(path.join(repo, front.src), n => /\.(t|j)sx?$/.test(n) && !/\.(spec|test)\./.test(n)).flatMap(p => [...U.leer(p).matchAll(/import\.meta\.env\.([A-Z][A-Z0-9_]+)|['"`](VITE_[A-Z0-9_]+)['"`]/g)].map(m => m[1] || m[2])))].filter(n => !/^(MODE|DEV|PROD|SSR|BASE_URL)$/.test(n)).sort() : [];
  for (const [b, lista] of [[back && { ...back, tipo: 'Backend' }, vars], [front && { ...front, tipo: 'Frontend' }, varsFront]]) {
    if (!b || !lista.length) continue;
    authOff.push(...lista.filter(n => /AUTH_DISABLED$/.test(n)).map(n => [n, b.tipo]));
    const grupos = new Map(); for (const n of lista) { const g = temaDe(n); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(n); }
    s9.push('', `**${b.tipo} (${cod(b.ruta)})**`, '', tabla(['Grupo', 'Variables'], [...grupos].map(([g, l]) => [g, l.map(n => cod(n) + (SENSIBLE.test(n) ? ' 🔒' : '')).join(', ')])));
  }
  if (authOff.length) s9.push('', '> [!NOTE]', '> ' + authOff.map(([n, tp]) => cod(n + '=true') + ' (' + tp.toLowerCase() + ')').join(' y ') + (authOff.length > 1 ? ' desactivan' : ' desactiva') + ' la autenticación para pruebas en un equipo local, sin depender del proveedor de identidad ni de credenciales reales.');
  const pasos = [];
  if (back) {
    const reqDev = ['requirements-dev.txt', 'requirements.txt'].find(n => U.existe(path.join(repo, back.ruta, n)));
    pasos.push(`Crear un entorno virtual de Python en \`${back.ruta}\` (\`.venv\`) e instalar dependencias: \`pip install -r ${reqDev}\`.`);
    pasos.push(envVersionado(back.ruta) ? `Crear \`.env.local\` en \`${back.ruta}\` (ignorado por git) con los valores locales de las variables del backend; se piden por el canal autorizado. El \`.env\` versionado trae los marcadores del pipeline y **no se edita**.` : `Crear el \`.env\` de \`${back.ruta}\` con las variables del backend (los valores se piden por el canal autorizado).`);
    if (uvicorn) pasos.push(`Levantar el backend: \`${uvicorn[1].trim()}\` dentro de \`${back.ruta}\` (documentado en \`${uvicorn[0]}\`).` + (f.migraciones.herramienta && /migr/i.test(((a.backend || {}).pipeline || []).map(p => p.lineas.join(' ')).join(' ')) ? ' Al arrancar contra una base de datos aplica las migraciones pendientes.' : ''));
  }
  if (front) {
    const sc = (U.leerJson(path.join(repo, front.ruta, 'package.json'), {}).scripts) || {}; const run = ['dev', 'start'].find(k => sc[k]);
    pasos.push(`Instalar dependencias del frontend: \`npm install\` dentro de \`${front.ruta}\`.`);
    pasos.push(envVersionado(front.ruta) ? `Crear \`.env.local\` en \`${front.ruta}\` con los valores locales de las variables del frontend.` : `Crear el \`.env\` de \`${front.ruta}\` con las variables del frontend.`);
    if (run) pasos.push(`Levantar el frontend: \`npm run ${run}\` dentro de \`${front.ruta}\`` + ((puertos.find(x => x[0].startsWith('Frontend')) || [])[1] ? ` (puerto ${puertos.find(x => x[0].startsWith('Frontend'))[1]}).` : '.'));
  }
  s9.push('', '### Pasos para levantar el ambiente en un equipo local', '', pasos.length ? pasos.map((p, k) => (k + 1) + '. ' + p).join('\n') : NC);
  const compsP = [...new Set(pipes.map(p => p.componente).filter(Boolean))];
  s9.push('', '### Ambientes y pipelines de despliegue', '', det.length ? tabla(['Rama', 'Ambiente', ...compsP.map(c => 'Variable Group — ' + c)], det.map(e => [cod(e.rama), e.entorno ? pill(e.entorno) : '—', ...compsP.map(c => grupoDe(e.rama, c) || '—')])) : 'No hay pipelines con ambientes declarados en el repositorio.', '', pipes.length ? 'Integrar código a una de estas ramas dispara el pipeline (' + pipes.map(p => cod(p.archivo)).join(', ') + ') del ambiente correspondiente. Los valores de cada Variable Group tienen acceso restringido y no están en el repositorio.' : '');
  const cache = back && U.existe(path.join(repo, back.ruta, 'common', 'cache_tablero.py'));
  const filasOrigen = s.modelos.map(m => [m.id + ' ' + m.nombre, m.campos.Origen || '—', m.campos.Frecuencia || '—', m.campos.Volumen || '—']);
  s9.push('', '### Origen y frescura de los datos', '', filasOrigen.length ? tabla(['Modelo', 'Origen', 'Frecuencia', 'Volumen'], filasOrigen) : 'La especificación no declara modelos (MOD).', '',
    [tablas.some(t => t.nombre === 'FECHA_CARGUE') ? 'La fecha del último cargue se registra en la tabla `FECHA_CARGUE`.' : '', cache ? 'El API mantiene en memoria un caché de dos niveles (`common/cache_tablero.py`) que se recarga al detectar un cargue nuevo.' : ''].filter(Boolean).join(' '));
  out.push('', bloque('AUTO', 's9-ambientes', s9.join('\n')));

  const areaDeTabla = t => { const m = a && a.modulos.find(x => x.id === t.modulo); const cap = m && (m.capacidades.find(c => c.principal) || m.capacidades[0]); return cap ? areaDeCap[cap.id] : null; };
  const nombreEnt = t => String(t.entidad || t.nombre).replace(/[^A-Za-z0-9_]/g, '_');
  const mer = ['## 10. Modelo entidad-relación (MER)', '', `${tablas.length} tablas, tomadas de los modelos SQLAlchemy del API. Cada diagrama muestra las claves (PK, FK) y las relaciones; el detalle de columnas está en la página Modelo de datos.`];
  const grupos = new Map(); for (const t of tablas) { const ar = areaDeTabla(t); const m = a && a.modulos.find(x => x.id === t.modulo); const k = ar ? nombreArea(ar) : m ? m.nombre : 'Tablas sin módulo'; if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(t); }
  let nDiag = 0;
  for (const [g, ts] of grupos) {
    for (let i = 0; i < ts.length; i += 16) {
      const parte = ts.slice(i, i + 16); const nombres = new Set(parte.map(t => t.nombre)); nDiag++;
      mer.push('', `### ${g}${ts.length > 16 ? ' (' + (i / 16 + 1) + ')' : ''}`, '', '```mermaid', 'erDiagram');
      for (const t of parte) for (const fk of t.fks) if (nombres.has(fk.ref)) { const r = parte.find(x => x.nombre === fk.ref); mer.push(`    ${nombreEnt(r)} ||--o{ ${nombreEnt(t)} : "${String(fk.col).replace(/"/g, '')}"`); }
      for (const t of parte) {
        const fkCols = new Set(t.fks.flatMap(fk => String(fk.col).split(/,\s*/)));
        const cols = t.columnas.filter(c => c.pk || fkCols.has(c.nombre)).slice(0, 8);
        mer.push(`    ${nombreEnt(t)} {`, ...cols.map(c => `        ${String(c.tipo || 'col').replace(/[^A-Za-z0-9_]/g, '_')} ${String(c.nombre).replace(/[^A-Za-z0-9_]/g, '_')} ${c.pk ? 'PK' : 'FK'}`), '    }');
      }
      mer.push('```');
    }
  }
  const rels = tablas.flatMap(t => t.fks.map(fk => [fk.ref, '1 a 0..N', t.nombre, cod(fk.col) + (fk.nombre ? ' (' + fk.nombre + ')' : '') + (fk.ondelete ? ' · ON DELETE ' + fk.ondelete : '')]));
  if (rels.length) mer.push('', '### Relaciones', '', tabla(['Entidad', 'Cardinalidad', 'Relacionada', 'Clave foránea'], rels));
  out.push('', bloque('AUTO', 's10-mer', mer.join('\n')));

  const openapi = (api && api.openapi) || {};
  const mainPy = back ? leerArch(path.join(back.ruta, 'main.py')) : '';
  const codValidacion = (mainPy.match(/exception_handler\(\s*RequestValidationError\s*\)[\s\S]{0,1200}?status_code\s*=\s*(\d{3})/) || [])[1] || '422';
  const acceso = e => (accesoDe(e) === 'clave' ? 'API key' : e.publico ? 'Pública' : e.roles ? 'Rol ' + e.roles : 'Sesión');
  const detalle = e => {
    const k = contrato(openapi, e); const acc = accesoDe(e);
    const codigos = [[k.exito, 'Operación correcta'], ...(k.filas.length ? [[codValidacion, 'Los datos enviados no cumplen las validaciones de Pydantic']] : []),
      ...(acc !== 'publico' ? [['401', 'Sin sesión válida' + (acc === 'clave' ? ' o sin clave de integración' : '')]] : []), ...(acc === 'permiso' ? [['403', 'El usuario no tiene el rol requerido']] : [])];
    return ['', `<details id="${anclaApi(e)}">`, `<summary>\`${e.metodo} ${e.ruta}\`</summary>`, '', '**Request**', '', k.filas.length ? tabla(['Parámetro', 'Ubicación', 'Tipo', 'Obligatorio', 'Validación'], k.filas) : 'Sin parámetros.', '',
      '**Response:** ' + k.respuesta, ...(k.esquema.length ? ['', tabla(['Campo', 'Tipo', 'Obligatorio'], k.esquema)] : []), '', '**Códigos de respuesta**', '', tabla(['Código', 'Cuándo'], codigos), '', '</details>'].join('\n');
  };
  const apiMd = ['## 11. Matriz de APIs del backend', '', '> [!NOTE]', '> **Contrato común.** Las rutas cuelgan del prefijo `/' + ((a && a.backend && a.backend.prefijo) || 'api') + '` y, salvo las públicas, exigen sesión (`Authorization: Bearer`). La columna Acceso dice qué dependencia de seguridad de FastAPI las protege. Cada ruta enlaza a su detalle: request (parámetros de ruta, query, cabecera y cuerpo con su tipo, si son obligatorios y sus validaciones de Pydantic) y response (esquema del `response_model`), leídos del OpenAPI que genera la aplicación. Solo tipos y validaciones: ningún valor de ejemplo.'];
  const porArea = new Map();
  for (const e of eps) { const caps = e.modulo ? capsDeModulo(e.modulo.id) : []; const ar = caps.length ? areaDeCap[caps[0]] : null; const k = ar ? nombreArea(ar) : 'Plataforma y transversales'; if (!porArea.has(k)) porArea.set(k, []); porArea.get(k).push(e); }
  for (const [g, l] of porArea) {
    apiMd.push('', `### ${g}`, '', tabla(['Método', 'Ruta', 'Propósito', 'Parámetros de ruta', 'Acceso', 'PAN', 'Router'], l.map(e => {
      const op = (((openapi.paths || {})[e.ruta] || {})[e.metodo.toLowerCase()]) || {};
      const proposito = String(op.description || '').split(/\n\s*\n|\.\s/)[0].replace(/\s+/g, ' ').trim() || op.summary || U.legible(e.nombre || '');
      const params = (String(e.ruta).match(/\{[^}]+\}/g) || []).map(p => cod(p.replace(/[{}]/g, ''))).join(', ');
      return [e.metodo, '[`' + e.ruta + '`](#' + anclaApi(e) + ')', proposito, params || '—', acceso(e), (e.modulo ? capsDeModulo(e.modulo.id) : []).slice(0, 4).join(', ') || '—', cod(e.archivo)];
    })));
    apiMd.push('', '#### Detalle de request y response', ...l.map(detalle));
  }
  out.push('', bloque('AUTO', 's11-apis', apiMd.join('\n')));

  const md = out.join('\n') + '\n';
  const destino = U.existe(path.join(salida, 'PRODUCT.md')) ? path.join(salida, 'PRODUCT.borrador.md') : path.join(salida, 'PRODUCT.md');
  U.escribir(destino, md);
  const pend = (md.match(/\[SIN DATO EN REPO:/g) || []).length;
  console.log('Borrador: ' + destino + ' · ' + s.capacidades.length + ' PAN y ' + funcs.length + ' secciones en el catálogo · ' + inds.length + ' IND · ' + nDiag + ' diagramas MER · ' + eps.length + ' endpoints · ' + pend + ' vacíos [SIN DATO EN REPO] por resolver');
  if (destino.endsWith('borrador.md')) console.log('PRODUCT.md ya existía: compara y lleva al .md los bloques AUTO actualizados; los CURADO no se tocan.');
}

if (require.main === module) {
  const o = U.argumentos({ salida: { ayuda: 'carpeta de salida (la de generar_reporte.js)', def: 'Recursos/Documentacion/Producto' }, repo: { ayuda: 'raíz del proyecto (por defecto la que registró extraer.js)' }, ajustes: { ayuda: 'archivo de ajustes (por defecto <salida>/ajustes.json)' } }, AYUDA);
  borrador(o);
}
module.exports = { borrador };
