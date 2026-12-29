import { Lienzo } from './Lienzo';

const MESES = [58, 66, 52, 70, 62, 64];

export function CalcularCoberturaHistorica() {
    return (
        <Lienzo nombre="calcular_cobertura_historica" alto={130}>
            {MESES.map((alto, i) => (
                <rect key={i} x={14 + i * 23} y={98 - alto} width="16" height={alto} rx="2" className="paso-1 [--desde:scaleY(0)] origin-bottom fill-primary" />
            ))}
            <path d="M14 98h131" className="stroke-lite" />
            <text x="80" y="114" textAnchor="middle" className="fill-gray">Últimos 6 meses</text>
            <path d="M156 62h26m-7-6l7 6l-7 6" fill="none" strokeWidth="2" className="paso-2 [--desde:translateX(-12px)] stroke-primary" />
            <g className="paso-3 [--desde:scale(0.6)] origin-center">
                <rect x="194" y="34" width="112" height="54" rx="8" className="fill-primary" />
                <text x="250" y="52" textAnchor="middle" className="fill-white">Cobertura</text>
                <text x="250" y="76" fontSize="22" fontWeight="bold" textAnchor="middle" className="fill-white">1,10</text>
            </g>
            <text x="250" y="114" textAnchor="middle" className="paso-4">Coloca 10 % más</text>
        </Lienzo>
    );
}
