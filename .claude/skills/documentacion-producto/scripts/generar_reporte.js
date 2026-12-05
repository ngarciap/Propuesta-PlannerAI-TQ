#!/usr/bin/env node
'use strict';
const path = require('path');
const U = require('./_comun');
const EXTRAER = require('./extraer');

const AYUDA = `
generar_reporte.js — Corre todo el flujo determinista en una sola orden:
  1. extraer.js                 hechos del proyecto → <salida>/datos/*.json (+ resumen.json compacto para el agente)
  2. diagramas_arquitectura.js  diagramas SVG de arquitectura → <salida>/datos/diagramas.json
  3. armar_reporte.js           informe autocontenido → <salida>/PRODUCT.html (con las secciones de <salida>/PRODUCT.md)
Si <salida>/contenido.json no existe, el informe sale con textos tomados de la especificación (marcados como automáticos);
el agente redacta contenido.json y PRODUCT.md y vuelve a correr solo el paso 3 (--solo-armar).
Por defecto <salida> = <repo>/Recursos/Documentacion/Producto.

Uso:  node scripts/generar_reporte.js --repo <proyecto> [--salida <carpeta>] [--especificaciones <json>] [--python <intérprete>] [--solo-armar]
`;
const o = U.argumentos(Object.assign({}, EXTRAER.OPCIONES, {
  producto: { ayuda: 'PRODUCT.md (por defecto <salida>/PRODUCT.md)', def: undefined },
  contenido: { ayuda: 'textos de negocio (por defecto <salida>/contenido.json)', def: undefined },
  'solo-armar': { ayuda: 'no vuelve a extraer ni a dibujar: solo arma el HTML con los datos existentes', bandera: true },
}), AYUDA);
const salida = path.resolve(o.salida || path.join(path.resolve(o.repo), 'Recursos', 'Documentacion', 'Producto'));
if (!o['solo-armar']) {
  EXTRAER.ejecutar(Object.assign({}, o, { salida }));
  require('./diagramas_arquitectura').ejecutar({ salida });
}
require('./armar_reporte').armar({ salida, contenido: o.contenido, ajustes: o.ajustes, producto: o.producto, repo: o.repo });
console.log('Siguiente paso: node scripts/verificar-informe.mjs "' + path.join(salida, 'PRODUCT.html') + '" "' + path.join(salida, 'PRODUCT.md') + '" (y node scripts/verificar-navegador.mjs --html ...)');
