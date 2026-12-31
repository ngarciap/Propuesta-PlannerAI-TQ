import { createServer } from 'node:http';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const puerto = Number(process.argv[2] ?? 8099);
const numero = (texto) => Number((texto ?? '').replaceAll('.', ''));

const PANTALLAS = { inicio: '/', gráfica: '/grafica', móvil: '/so-movil', tabla: '/planeacion', configuración: '/configuracion' };

function navegar(mensaje) {
  const pantalla = Object.entries(PANTALLAS).find(([nombre]) => mensaje.includes(nombre))?.[1];
  const [pais, mercado, marca] = [/ecuador|colombia/, /protección solar|antigripales/, /marca \w/].map((r) => r.exec(mensaje)?.[0]);
  const forecast = mensaje.includes('forecast') ? !/^(quita|oculta)/.test(mensaje) : undefined;
  const dashboard = mensaje.includes('inventario') ? 'inventario' : undefined;
  return { name: 'navegar', input: { pantalla, pais, mercado, marca, forecast, dashboard } };
}

function orquestar(mensaje, continua, porVoz, original) {
  const cifra = / y (pon .*)$/.exec(mensaje);
  if (porVoz && cifra) return [navegar(mensaje.slice(0, cifra.index)), { name: 'delegar_planificador', input: { continua, parte: original.match(/pon .*$/i)[0] } }];
  if (/^(abre|ve a|filtra|muestra|quita|oculta)/.test(mensaje)) return porVoz ? navegar(mensaje) : { name: 'conversar', input: { motivo: 'navegacion' } };
  return /^(hola|gracias)/.test(mensaje)
    ? { name: 'conversar', input: { motivo: 'gracias' } }
    : { name: mensaje.startsWith('¿') || mensaje.includes('viabilidad') ? 'delegar_analista' : 'delegar_planificador', input: { continua } };
}

function analizar(mensaje) {
  if (!/viab/.test(mensaje)) return { name: 'consultar_mercado', input: {} };
  const participacion = /(\d+) ?%/.exec(mensaje)?.[1];
  return { name: 'evaluar_viabilidad', input: { marca: /marca \w/.exec(mensaje)?.[0], participacion_pct: participacion && Number(participacion) } };
}

function planificar(mensaje, anterior) {
  const marca = /marca \w/.exec(mensaje)?.[0];
  const mes = MESES.findIndex((m) => mensaje.includes(m)) + 1;
  if (mensaje.includes('llenado de piscina')) {
    return { name: 'registrar_evento', input: { marca, mes, monto: numero(/por ([\d.]+)/.exec(mensaje)?.[1]) } };
  }
  if (mensaje.includes('forecast') || anterior.includes('copiar_forecast')) {
    const variables = [...(/mercado/.test(mensaje) ? ['mercado'] : []), ...(/som|participación/.test(mensaje) ? ['participacion'] : [])];
    return { name: 'copiar_forecast', input: { variables } };
  }
  const total = /evacuación de la línea en ([\d.]+)/.exec(mensaje)?.[1];
  if (total) return { name: 'distribuir_total', input: { nivel: 'linea', total_evacuacion: numero(total), congelar: mensaje.includes('sin tocar') ? [{ marca }] : [] } };
  const cierre = /cerrando el año en (\d+)/.exec(mensaje)?.[1];
  if (cierre) return { name: 'ajustar_gradual', input: { variable: 'participacion', marca, cierre: Number(cierre) } };
  const fijar = (input) => ({ name: 'fijar_celdas', input: { variable: 'mercado', ...input } });
  const participacion = /participación de marca \w en (\d+)/.exec(mensaje)?.[1];
  if (participacion) return fijar({ variable: 'participacion', marca, periodos: [{ alcance: 'ano', total: Number(participacion) }] });
  const cadaMes = /todos los meses.* (\d+) ?mil millones/.exec(mensaje)?.[1];
  if (cadaMes) return fijar({ cada_mes: Number(cadaMes) * 1000 });
  const crecimiento = /crezca el año (\d+)/.exec(mensaje)?.[1];
  if (crecimiento) return fijar({ periodos: [{ alcance: 'ano', crecimiento_pct: Number(crecimiento) }] });
  const delTrimestre = /crecimiento del trimestre (\d) en (\d+)/.exec(mensaje);
  if (delTrimestre) return fijar({ periodos: [{ alcance: 'trimestre', trimestre: Number(delTrimestre[1]), crecimiento_pct: Number(delTrimestre[2]) }] });
  const trimestre = /trimestre (\d) en ([\d.]+)/.exec(mensaje);
  if (trimestre) return fijar({ periodos: [{ alcance: 'trimestre', trimestre: Number(trimestre[1]), total: numero(trimestre[2]) }] });
  const variable = `${anterior} ${mensaje}`.includes('evacuación') ? 'evacuacion' : 'mercado';
  const cifra = numero(/\d[\d.]*/.exec(mensaje)?.[0]);
  return mes && cifra ? fijar({ variable, valores: { [mes]: cifra } }) : { name: 'pedir_dato', input: { falta: 'periodo_o_cifra' } };
}

// Imita /v1/messages del proveedor: responde como el agente que dice el prompt del sistema.
createServer((req, res) => {
  if (req.method !== 'POST') return res.end('ok');
  let cuerpo = '';
  req.on('data', (c) => (cuerpo += c));
  req.on('end', () => {
    const pedido = JSON.parse(cuerpo);
    const [mensaje, anterior = ''] = pedido.messages.at(-1).content.toLowerCase().split('mensaje actual: ').reverse();
    const llamada = pedido.system.startsWith('Eres el Orquestador') ? orquestar(mensaje, pedido.messages.length > 1, pedido.tools.some((t) => t.name === 'navegar'), pedido.messages.at(-1).content)
      : pedido.system.startsWith('Eres el Analista') ? analizar(mensaje) : planificar(mensaje, anterior);
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_e2e', type: 'message', role: 'assistant', model: pedido.model,
      content: [llamada].flat().map((l, i) => ({ type: 'tool_use', id: `toolu_e2e${i}`, ...l })),
      stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
  });
}).listen(puerto, '127.0.0.1');
