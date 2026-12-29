import { Lienzo } from './Lienzo';

const VARIABLES = [{ nombre: 'Mercado', x: 10 }, { nombre: 'Participación', x: 118 }, { nombre: 'Evacuación', x: 226 }];

const Candado = ({ x }: { x: number }) => (
    <>
        <path d={`M${x - 5} 20v-5a5 5 0 0 1 10 0v5`} fill="none" strokeWidth="2" className="stroke-primary" />
        <rect x={x - 8} y="19" width="16" height="12" rx="2" className="fill-primary" />
    </>
);

export function CambiarModoCalculo() {
    return (
        <Lienzo nombre="cambiar_modo_calculo" alto={110}>
            {VARIABLES.map(({ nombre, x }) => (
                <g key={nombre}>
                    <rect x={x} y="38" width="84" height="32" rx="5" className="fill-primary-pale stroke-lite" />
                    <text x={x + 42} y="58" textAnchor="middle">{nombre}</text>
                </g>
            ))}
            <text x="106" y="59" fontSize="14" textAnchor="middle">×</text>
            <text x="214" y="59" fontSize="14" textAnchor="middle">=</text>
            <Candado x={52} />
            <g className="paso-2 [--opacidad:1] [--desde:translateX(-108px)]"><Candado x={268} /></g>
            <g className="paso-2 [--opacidad:1] [--desde:translateX(108px)]">
                <rect x="118" y="38" width="84" height="32" rx="5" fill="none" strokeWidth="2" strokeDasharray="5 3" className="stroke-warning" />
                <text x="160" y="88" textAnchor="middle" className="fill-warning">Se calcula</text>
            </g>
        </Lienzo>
    );
}
