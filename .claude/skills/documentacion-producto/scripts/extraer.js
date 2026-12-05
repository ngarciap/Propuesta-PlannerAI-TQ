#!/usr/bin/env node
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');
const U = require('./_comun');
const { descubrir } = require('./_fuentes');
const { extraerEspecificacion } = require('./_especificacion');
const { extraerCodigo } = require('./_codigo');
const SEQ = require('./_secuencias');
const INFRA = require('./_infra');
const PAT = require('./_patrones');
const INTEG = require('./_integraciones');
const AREAS = require('./_areas');

const AYUDA = `
extraer.js — Lee el proyecto (especificación, código, documentación, git) y deja los hechos en <salida>/datos/:
  fuentes.json       qué fuentes existen (raíces, documentación, despliegue, migraciones, git, stack)
  api.json           introspección del backend FastAPI (extraer_api.py): endpoints con OpenAPI y seguridad, tablas, variables
  specs.json         PAN (capacidades) con sus secciones (FUNC), RN, CA y límites; MOD con IND y CV; INT; reglas generales
  arquitectura.json  módulos, bloques, endpoints, pantallas, tablas y conexiones entre módulos
  secuencias.json    candidatas a diagrama de secuencia y criterio de selección
  infra.json         evidencia de infraestructura y si alcanza el umbral para dibujar el diagrama de despliegue
  patrones.json      patrones de arquitectura y de diseño con evidencia en el código (catálogo: assets/patrones.json)
  integraciones.json por cada INT y sistema externo, qué viaja, cómo y cuándo
  resumen.json       versión COMPACTA para el agente: léela en vez de abrir el código o la especificación
No modifica el proyecto. Requiere especificaciones/especificaciones.json (lo genera scripts/validar_especificaciones.py)
y el Python del API con sus dependencias (por defecto <X>.API/.venv).

Uso:  node scripts/extraer.js --repo <raíz> --salida <carpeta> [--especificaciones <json>] [--python <intérprete>] [--ajustes <json>]
`;

function pythonDelApi(apiDir, forzado) {
  if (forzado) return path.resolve(forzado);
  const cands = ['.venv/bin/python', '.venv/Scripts/python.exe', 'venv/bin/python', 'venv/Scripts/python.exe'].map(p => path.join(apiDir, p));
  const py = cands.find(U.existe);
  if (!py) U.salir('No se encontró el Python del API en ' + apiDir + ' (.venv o venv). Crea el entorno con las dependencias del API o indica el intérprete con --python.');
  return py;
}

function introspeccion(repo, back, datos, python) {
  const apiDir = path.join(repo, back.ruta); const destino = path.join(datos, 'api.json');
  const r = spawnSync(pythonDelApi(apiDir, python), [path.join(__dirname, 'extraer_api.py'), '--api', apiDir, '--salida', destino],
    { cwd: apiDir, encoding: 'utf8', env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1', BE_USE_MOCK: 'BACK_MOCK', BE_AUTH_DISABLED: 'false' }), timeout: 300000 });
  if (r.error) U.salir('No se pudo ejecutar extraer_api.py: ' + r.error.message);
  if (r.status !== 0) U.salir('extraer_api.py falló (código ' + r.status + '):\n' + String(r.stderr || '').trim().split('\n').slice(-6).join('\n'));
  process.stdout.write(r.stdout);
  return U.leerJson(destino, null);
}

function resumen(f, s, a, sq, inf, pat, integ, ar) {
  const caps = s.capacidades.map(c => ({ id: c.id, nombre: c.nombre, tipo: c.tipo, modelo: c.modelo, estado: c.estado, ado: c.ado, desc: U.recortar(U.textoPlano(c.descripcion), 220),
    n: { secciones: c.funcs.length, rn: c.rns.length, ca: c.funcs.reduce((x, y) => x + y.criterios.length, 0), lim: c.lims.length }, funcs: c.funcs.map(x => x.id + ' ' + U.recortar(x.nombre, 70)) }));
  const cnt = {}; for (const c of a.conexiones) cnt[c.tipo] = (cnt[c.tipo] || 0) + 1;
  return {
    proyecto: f.proyecto.nombre, git: f.git, stack: f.stack, backend: f.backend.map(b => b.marco + ' en ' + b.ruta), frontend: f.frontend.map(x => x.marco + ' en ' + x.ruta),
    fuentes: { especificacion: s.fuente, docs: f.docs.slice(0, 40), despliegue: f.despliegue, migraciones: f.migraciones.archivos.length, entorno: f.entorno.slice(0, 60) },
    ado: s.configuracion.ado || null,
    capacidades: caps,
    modelos: s.modelos.map(m => ({ id: m.id, nombre: m.nombre, estado: m.estado, ado: m.ado, ind: m.inds.map(i => i.id + ' ' + i.nombre), rn: m.rns.length })),
    integracionesSpec: s.integraciones.map(i => i.id + ' ' + i.nombre + (i.tipo ? ' (' + i.tipo + ')' : '')),
    reglasGenerales: s.reglas_generales.map(r => r.id + (r.tecnica ? ' [técnica]' : '')),
    areas: AREAS.compacto(ar),
    arquitectura: {
      dominios: a.dominios.map(d => d.nombre + ': ' + d.modulos.join(', ')),
      modulos: a.modulos.map(m => ({ id: m.id, nombre: m.nombre, dominio: m.dominio, caps: m.capacidades.map(c => c.id + (c.principal ? '*' : '')), ep: m.controladores.reduce((x, c) => x + c.endpoints.length, 0), pant: m.paginas.length, tab: m.tablas.length })),
      externos: a.externos.map(e => e.id + ' = ' + e.nombre), conexiones: cnt, pipeline: a.backend ? a.backend.pipeline.map(p => p.titulo) : [], seguridad: a.backend ? a.backend.seguridad : null,
      datos: { motor: a.datos.motor, orm: a.datos.orm, tablas: a.datos.tablas.length, fks: a.datos.tablas.reduce((x, t) => x + t.fks.length, 0) },
      paginasSinModulo: a.paginasSinModulo.slice(0, 15), frontendCarpetas: a.frontendCarpetas.map(c => c.id + '→' + (c.modulo || '?')),
    },
    secuencias: SEQ.compacto(sq),
    infraestructura: { suficiente: inf.suficiente, puntaje: inf.puntaje + '/' + inf.total, umbral: inf.umbral, plataforma: inf.plataforma, ambientes: inf.ambientes, pipelines: inf.pipelines.length, alojamiento: [...new Set(inf.alojamiento.map(x => x.tipo))], bd: inf.bd, externos: inf.externos.map(e => e.nombre), faltan: inf.falta, motivo: inf.motivo,
      ambientesDetalle: (inf.ambientesDetalle || []).map(e => 'rama ' + e.rama + (e.etapa ? ' → etapa ' + e.etapa : '') + (e.entorno ? ' → entorno ' + e.entorno : '') + ' → ' + e.componentes.map(c => (c.componente || '?') + (c.aloj ? ' en ' + c.aloj : '')).join(' + ')) },
    integraciones: INTEG.compacto(integ),
    patrones: PAT.compacto(pat),
    heuristicas: a.heuristicas, avisos: a.avisos,
  };
}

function ejecutar(o) {
  const repo = path.resolve(o.repo || '.');
  if (!U.esDir(repo)) U.salir('No existe la carpeta del proyecto: ' + repo);
  const salida = path.resolve(o.salida || path.join(repo, 'Recursos', 'Documentacion', 'Producto'));
  const ajPath = o.ajustes ? path.resolve(o.ajustes) : path.join(salida, 'ajustes.json');
  const ajustes = U.leerJson(ajPath, {});
  const t0 = Date.now();
  const datos = path.join(salida, 'datos');
  const f = descubrir(repo, ajustes); f.raizRepo = repo;
  const s = extraerEspecificacion(repo, o.especificaciones);
  const api = f.backend[0] ? introspeccion(repo, f.backend[0], datos, o.python) : null;
  const a = extraerCodigo(repo, f, s, api, ajustes);
  U.escribirJson(path.join(datos, 'fuentes.json'), f);
  U.escribirJson(path.join(datos, 'specs.json'), s);
  U.escribirJson(path.join(datos, 'arquitectura.json'), a);
  const sq = SEQ.calcular(s, a); U.escribirJson(path.join(datos, 'secuencias.json'), sq);
  const inf = INFRA.evidencia(repo, f, a); U.escribirJson(path.join(datos, 'infra.json'), inf);
  const pat = PAT.calcular(repo, f, a, ajustes); U.escribirJson(path.join(datos, 'patrones.json'), pat);
  const integ = INTEG.calcular(repo, f, a, s); U.escribirJson(path.join(datos, 'integraciones.json'), integ);
  const ar = AREAS.calcular(s, ajustes);
  const r = resumen(f, s, a, sq, inf, pat, integ, ar); U.escribirJson(path.join(datos, 'resumen.json'), r);
  const cnt = r.arquitectura.conexiones;
  console.log('Proyecto: ' + r.proyecto + (f.git.remoto ? ' · ' + f.git.remoto + ' (' + (f.git.rama || '?') + ')' : ' · sin remoto git'));
  console.log('Backend: ' + (r.backend.join(', ') || '—') + ' · Frontend: ' + (r.frontend.join(', ') || '—') + ' · Datos: ' + (a.datos.motor || '—'));
  console.log('Especificación (' + s.fuente + '): ' + s.modelos.length + ' MOD · ' + s.capacidades.length + ' PAN · ' + s.capacidades.reduce((x, c) => x + c.funcs.length, 0) + ' secciones · ' + s.modelos.reduce((x, m) => x + m.inds.length, 0) + ' IND · ' + s.integraciones.length + ' INT · Módulos de negocio: ' + ar.areas.length + (ajustes.areas ? ' (ajustes.json → areas)' : ' (por MOD)'));
  console.log('Código: ' + a.modulos.length + ' módulos en ' + a.dominios.length + ' bloques · ' + (a.backend ? a.backend.endpoints + ' endpoints (' + a.backend.seguridad.publicos + ' públicos) · ' : '') + a.datos.tablas.length + ' tablas · ' + a.datos.tablas.reduce((x, t) => x + t.fks.length, 0) + ' FK · ' + a.externos.length + ' sistemas externos');
  console.log('Secuencias: ' + sq.candidatas + ' candidatas · se generan ' + sq.requeridas + ' (máx. ' + sq.maximo + ') · Infraestructura: ' + (inf.suficiente ? 'datos suficientes para el diagrama (' + inf.puntaje + '/' + inf.total + ')' : 'sin diagrama (' + inf.motivo + ')'));
  console.log('Integraciones: ' + integ.length + ' con ' + integ.reduce((x, e) => x + e.flujos.length, 0) + ' flujos · Patrones con evidencia: ' + pat.arquitectura.length + ' de arquitectura y ' + pat.diseno.length + ' de diseño (de ' + pat.catalogo + ')');
  console.log('Conexiones: ' + (Object.entries(cnt).map(([k, v]) => k + ' ' + v).join(' · ') || 'ninguna'));
  for (const av of a.avisos.concat(ar.avisos)) U.aviso(av);
  console.log('Datos en ' + datos + ' (lee resumen.json) · ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  return { salida, datos, fuentes: f, specs: s, arquitectura: a, resumen: r, ajustes };
}

const OPCIONES = {
  repo: { ayuda: 'raíz del proyecto a documentar', def: '.' },
  salida: { ayuda: 'carpeta de salida del informe (datos/ queda dentro)', def: undefined },
  especificaciones: { ayuda: 'especificaciones.json (por defecto <repo>/especificaciones/especificaciones.json)', def: undefined },
  python: { ayuda: 'intérprete de Python con las dependencias del API (por defecto <X>.API/.venv)', def: undefined },
  ajustes: { ayuda: 'archivo de ajustes (por defecto <salida>/ajustes.json si existe)', def: undefined },
};

if (require.main === module) ejecutar(U.argumentos(OPCIONES, AYUDA));
module.exports = { ejecutar, OPCIONES };
