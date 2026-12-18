import { createServer } from 'node:http';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const puerto = Number(process.argv[2] ?? 8099);

// Imita /v1/messages del proveedor: toma el mercado del enum que el mensaje nombra, el primer mes nombrado y la primera cifra.
createServer((req, res) => {
  if (req.method !== 'POST') return res.end('ok');
  let cuerpo = '';
  req.on('data', (c) => (cuerpo += c));
  req.on('end', () => {
    const pedido = JSON.parse(cuerpo);
    const mensaje = pedido.messages.at(-1).content.toLowerCase();
    const mercado = pedido.tools[0].input_schema.properties.mercado.enum.find((m) => mensaje.includes(m.toLowerCase()));
    const mes = MESES.findIndex((m) => mensaje.includes(m)) + 1;
    const cifra = Number((mensaje.match(/\d[\d.]*/)?.[0] ?? '').replaceAll('.', ''));
    const content = mercado && mes && cifra
      ? [{ type: 'tool_use', id: 'toolu_e2e', name: pedido.tools[0].name, input: { mercado, valores: { [mes]: cifra } } }]
      : [{ type: 'text', text: 'Sin instrucción de cifras.' }];
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ id: 'msg_e2e', type: 'message', role: 'assistant', model: pedido.model, content,
      stop_reason: mercado ? 'tool_use' : 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }));
  });
}).listen(puerto, '127.0.0.1');
