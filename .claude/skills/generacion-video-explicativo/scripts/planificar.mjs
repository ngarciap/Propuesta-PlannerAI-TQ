#!/usr/bin/env node
/**
 * Plan de videos y guion base de cada uno, derivados de la especificación y de roles.ts. Desde la raíz del repositorio:
 *
 *   node .claude/skills/generacion-video-explicativo/scripts/planificar.mjs [--guiones Recursos/Videos/guiones]
 *        [--especificacion especificaciones/especificaciones.json]
 *        [--proceso <id> --titulo "<título>" --pasos PAN-02-S1@ADMIN,PAN-01-S2@USER]
 *
 * Nunca sobrescribe un guion existente: informa en qué difiere del que generaría.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const NO_SON_SECCIONES = new Set(['Historial', 'Lo que no hace', 'Indicadores', 'Glosario']);
const LIMITE_S = { general: 360, rol: 300, proceso: 300 };
const SEG_PANTALLA = 25;
const SEG_TELON = 10;

const args = process.argv.slice(2);
const opcion = (nombre, defecto) => {
    const i = args.indexOf(`--${nombre}`);
    return i >= 0 ? args[i + 1] : defecto;
};
const salir = (msg) => {
    console.error(msg);
    process.exit(2);
};

const WEB = readdirSync('.').find((n) => n.endsWith('.WEB'));
if (!WEB) salir('Ejecute el script desde la raíz del repositorio (la carpeta que contiene *.WEB).');
const { ROLES } = await import(pathToFileURL(resolve(WEB, 'scripts', 'app-por-rol.mjs')).href);

const rutaEspec = opcion('especificacion', join('especificaciones', 'especificaciones.json'));
if (!existsSync(rutaEspec)) {
    salir(`No existe ${rutaEspec}. Genérelo desde la raíz, con el .venv del API activado: python scripts/validar_especificaciones.py`);
}
const espec = JSON.parse(readFileSync(rutaEspec, 'utf8'));
const dirGuiones = opcion('guiones', join('Recursos', 'Videos', 'guiones'));
const envWeb = join(WEB, '.env');
const sistema = opcion('sistema')
    || (existsSync(envWeb) && readFileSync(envWeb, 'utf8').match(/^VITE_APP_NOMBRE=(.+)$/m)?.[1]?.trim())
    || 'la aplicación';

const sinCodigo = (s) => String(s ?? '').replace(/`/g, '').trim();
const lineas = (s) => String(s ?? '').split('\n').map((l) => l.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').trim()).filter(Boolean);
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const claveDe = (rolPan) => Object.keys(ROLES).find((k) => k === rolPan || ROLES[k] === rolPan || ROLES[k].split('.').pop() === rolPan);
const nombreRol = (clave) => ROLES[clave].split('.').pop();

const indicadores = new Map((espec.modelos ?? []).flatMap((m) => (m.indicadores ?? []).filter((i) => !i.retirado).map((i) => [i.id, i])));
const pantallas = (espec.pantallas ?? []).filter((p) => ['desa', 'operativo'].includes(p.estado)).map((p) => ({
    ...p,
    claves: (p.roles ?? []).map(claveDe).filter(Boolean),
    secs: (p.secciones ?? []).filter((s) => !NO_SON_SECCIONES.has(s.titulo)).map((s, i) => ({ ...s, id: `${p.id}-S${i + 1}` })),
}));
if (!pantallas.length) salir('No hay PAN en desa u operativo: no hay nada que grabar.');
const avisos = [];
pantallas.forEach((p) => (p.roles ?? []).filter((r) => !claveDe(r)).forEach((r) => avisos.push(`${p.id}: el rol «${r}» no está en ROLES`)));

function semillas(pan, sec) {
    const c = sec.campos ?? {};
    const inds = [...String(c.Indicadores ?? '').matchAll(/IND-\d+/g)].map((m) => indicadores.get(m[0])).filter(Boolean);
    return [
        c['Qué ve'] && `Qué ve: ${c['Qué ve']}`,
        ...inds.map((i) => `Cómo leer «${i.nombre}»: ${i.campos?.['Cómo leerlo'] ?? i.campos?.['Definición'] ?? ''}`),
        ...lineas(c['Si falla']).map((l) => `Si falla: ${l}`),
    ].filter(Boolean);
}

function escenaPantalla(pan, sec, clave, id = sec.id) {
    const c = sec.campos ?? {};
    const captura = sinCodigo(c.Captura) || null;
    if (!captura) avisos.push(`${sec.id}: la sección no tiene Captura; se graba sin resaltado ni zoom`);
    return {
        id, tipo: 'pantalla', rol: clave, ruta: pan.ruta ?? '/', captura, titulo: `${pan.nombre} · ${sec.titulo}`, cubre: [sec.id],
        acciones: [], sugerencias: [...lineas(c.Filtros), ...lineas(c['Qué puede hacer'])], semillas: semillas(pan, sec), narracion: '',
    };
}

const telon = (id, titulo, subtitulo, semillasTelon) => ({ id, tipo: 'telon', titulo, subtitulo, semillas: semillasTelon, narracion: '' });
const objetivos = (pans) => pans.map((p) => `${p.nombre}: ${p.campos?.Objetivo ?? ''}`);
const duracion = (escenas) => escenas.reduce((s, e) => s + (e.tipo === 'telon' ? SEG_TELON : SEG_PANTALLA), 0);

function guionGeneral() {
    const alcance = (clave) => pantallas.filter((p) => p.claves.includes(clave)).length;
    const escenas = pantallas.filter((p) => p.claves.length).map((p) => {
        const clave = [...p.claves].sort((a, b) => alcance(b) - alcance(a))[0];
        const sec = p.secs.find((s) => sinCodigo(s.campos?.Captura)) ?? p.secs[0];
        return { ...escenaPantalla(p, sec, clave, p.id), titulo: p.nombre, cubre: [p.id], semillas: [`Objetivo: ${p.campos?.Objetivo ?? ''}`, ...semillas(p, sec)] };
    });
    const quienes = Object.keys(ROLES).map((k) => `${nombreRol(k)}: ${pantallas.filter((p) => p.claves.includes(k)).map((p) => p.nombre).join(', ') || 'sin pantallas'}`);
    return {
        video: '00-general', tipo: 'general', titulo: sistema, sistema, pans: pantallas.map((p) => p.id), alcance: pantallas.map((p) => p.id),
        escenas: [
            telon('intro', sistema, 'Visión general', [...objetivos(pantallas), ...quienes]),
            ...escenas,
            telon('cierre', sistema, '', objetivos(pantallas)),
        ],
    };
}

function guionesRol(clave) {
    const pans = pantallas.filter((p) => p.claves.includes(clave));
    if (!pans.length) return [];
    const nombre = nombreRol(clave);
    const armar = (video, titulo, lista) => ({
        video, tipo: 'rol', titulo, sistema, rol: clave, pans: lista.map((p) => p.id), alcance: lista.flatMap((p) => p.secs.map((s) => s.id)),
        escenas: [
            telon('intro', titulo, sistema, [`Rol: ${nombre}`, ...objetivos(lista)]),
            ...lista.flatMap((p) => p.secs.map((s) => escenaPantalla(p, s, clave))),
            telon('cierre', titulo, '', objetivos(lista)),
        ],
    });
    const completo = armar(`rol-${slug(nombre)}`, `${sistema} para el rol ${nombre}`, pans);
    if (duracion(completo.escenas) <= LIMITE_S.rol) return [completo];
    return pans.map((p) => armar(`rol-${slug(nombre)}-${p.id.toLowerCase()}`, `${p.nombre} para el rol ${nombre}`, [p]));
}

function guionProceso(id, titulo, pasos) {
    const secciones = new Map(pantallas.flatMap((p) => p.secs.map((s) => [s.id, [p, s]])));
    const escenas = pasos.split(',').map((paso, i) => {
        const [idSec, clave] = paso.trim().split('@');
        const par = secciones.get(idSec);
        if (!par) salir(`${idSec}: no es una sección de un PAN en desa u operativo.`);
        if (!par[0].claves.includes(clave)) salir(`${idSec}: el rol ${clave} no está entre los roles de ${par[0].id}.`);
        return escenaPantalla(par[0], par[1], clave, `paso-${i + 1}-${idSec}`);
    });
    const ids = escenas.map((e) => e.cubre[0]);
    return {
        video: `proceso-${slug(id)}`, tipo: 'proceso', titulo, sistema, pans: [...new Set(ids.map((s) => s.replace(/-S\d+$/, '')))], alcance: ids,
        escenas: [telon('intro', titulo, sistema, []), ...escenas, telon('cierre', titulo, '', [])],
    };
}

function diferencias(actual, nuevo) {
    const porId = (g) => new Map(g.escenas.map((e) => [e.id, e]));
    const a = porId(actual);
    const n = porId(nuevo);
    const out = [];
    for (const id of n.keys()) if (!a.has(id)) out.push(`falta la escena ${id}`);
    for (const id of a.keys()) if (!n.has(id)) out.push(`la escena ${id} ya no sale de la especificación`);
    for (const [id, e] of n) {
        const v = a.get(id);
        if (!v) continue;
        for (const campo of ['ruta', 'captura', 'rol']) if (v[campo] !== e[campo]) out.push(`${id}.${campo}: «${v[campo]}» → «${e[campo]}»`);
    }
    if (JSON.stringify(actual.alcance) !== JSON.stringify(nuevo.alcance)) out.push(`alcance: ${actual.alcance} → ${nuevo.alcance}`);
    return out;
}

const guiones = [];
if (args.includes('--proceso')) {
    if (!opcion('pasos')) salir('--proceso requiere --pasos PAN-NN-Sk@ROL,…');
    guiones.push(guionProceso(opcion('proceso'), opcion('titulo', opcion('proceso')), opcion('pasos')));
} else {
    guiones.push(guionGeneral());
    for (const clave of Object.keys(ROLES)) {
        const g = guionesRol(clave);
        if (!g.length) avisos.push(`el rol ${clave} (${nombreRol(clave)}) no tiene PAN en desa u operativo: no lleva video`);
        guiones.push(...g);
    }
}

mkdirSync(dirGuiones, { recursive: true });
const plan = guiones.map((g) => ({ video: g.video, tipo: g.tipo, titulo: g.titulo, rol: g.rol ?? null, escenas: g.escenas.length, estimado_s: duracion(g.escenas) }));
if (!args.includes('--proceso')) writeFileSync(join(dirGuiones, 'plan.json'), JSON.stringify({ sistema, videos: plan, avisos }, null, 2) + '\n');

for (const g of guiones) {
    const ruta = join(dirGuiones, `${g.video}.json`);
    const estimado = duracion(g.escenas);
    const exceso = estimado > LIMITE_S[g.tipo] ? ` (supera ${LIMITE_S[g.tipo]} s)` : '';
    if (existsSync(ruta)) {
        const dif = diferencias(JSON.parse(readFileSync(ruta, 'utf8')), g);
        console.log(`= ${ruta} existe; no se toca.${dif.length ? ' Difiere de la especificación:' : ' Coincide con la especificación.'}`);
        dif.forEach((d) => console.log(`    - ${d}`));
    } else {
        writeFileSync(ruta, JSON.stringify(g, null, 2) + '\n');
        console.log(`+ ${ruta}: ${g.escenas.length} escenas, ~${estimado} s${exceso}`);
    }
}
avisos.forEach((a) => console.log(`AVISO: ${a}`));
