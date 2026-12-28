import { createServer } from 'node:http';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const puerto = Number(process.argv[2] ?? 8099);

// Imita /v1/messages del proveedor: informa el mercado permitido que el mensaje nombra (si lo nombra), el primer mes nombrado y la primera cifra.
createServer((req, res) => {
  if (req.method !== 'POST') return res.end('ok');
  let cuerpo = '';
  req.on('data', (c) => (cuerpo += c));
  req.on('end', () => {
    const pedido = JSON.parse(cuerpo);
    const mensaje = pedido.messages.at(-1).content.toLowerCase();
    const permitidos = /mercado (.+?) \(el único permitido\)|mercados (.+?)(?:\.|$)/m.exec(pedido.system);
    const lista = (permitidos?.[1] ?? permitidos?.[2] ?? '').split(', ').filter(Boolean);
    const nombrado = lista.find((m) => mensaje.includes(m.toLowerCase()));
    const mes = MESES.findIndex((m) => mensaje.includes(m)) + 1;
    const cifra = Number((mensaje.match(/\d[\d.]*/)?.[0] ?? '').replaceAll('.', ''));
    const cadaMes = /todos los meses.* (\d+) ?mil millones/.exec(mensaje)?.[1];
    const trimestre = Number(/trimestre (\d)/.exec(mensaje)?.[1] ?? 0);
    const crecimiento = /crezca el año (\d+)/.exec(mensaje)?.[1];
    const crecimientoTrimestre = /crecimiento del trimestre (\d) en (\d+)/.exec(mensaje);
    const periodo = crecimientoTrimestre ? { alcance: 'trimestre', trimestre: Number(crecimientoTrimestre[1]), crecimiento_pct: Number(crecimientoTrimestre[2]) }
      : trimestre ? { alcance: 'trimestre', trimestre, total: Number(/en ([\d.]+)/.exec(mensaje)?.[1].replaceAll('.', '')) }
      : crecimiento ? { alcance: 'ano', crecimiento_pct: Number(crecimiento) } : null;
    const entrada = periodo ? { periodos: [periodo] } : cadaMes ? { valores: Object.fromEntries(MESES.map((_, i) => [i + 1, Number(cadaMes) * 1000])) }
      : mes && cifra ? { valores: { [mes]: cifra } } : null;
    const content = entrada
      ? [{ type: 'tool_use', id: 'toolu_e2e', name: 'fijar_cifras_mercado', input: { ...(nombrado && { mercado: nombrado }), ...entrada } }]
      : [{ type: 'tool_use', id: 'toolu_e2e', name: 'no_aplica', input: { motivo: 'fuera_de_tema' } }];
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_e2e', type: 'message', role: 'assistant', model: pedido.model, content,
      stop_reason: 'tool_use', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
  });
}).listen(puerto, '127.0.0.1');
