import { Lienzo } from './Lienzo';

const RESTO = [
    { marca: 'B', cifra: '45.000', x: 131, ancho: 87, color: 'fill-accent' },
    { marca: 'C', cifra: '30.000', x: 218, ancho: 59, color: 'fill-teal' },
    { marca: 'D', cifra: '15.000', x: 277, ancho: 29, color: 'fill-lime' },
];

export function RedistribuirMarcas() {
    return (
        <Lienzo nombre="redistribuir_marcas" alto={118}>
            <text x="160" y="14" textAnchor="middle">Total línea: 150.000</text>
            <path d="M14 30v-7h292v7" fill="none" className="stroke-gray" />
            <rect x="14" y="38" width="292" height="36" className="fill-gray-soft" />
            <g className="paso-1 [--desde:scaleX(0)] origin-left">
                <rect x="14" y="38" width="117" height="36" className="fill-primary" />
                <text x="72" y="60" textAnchor="middle" className="fill-white">Foco: 60.000</text>
            </g>
            <g className="sale-3">
                <text x="218" y="60" textAnchor="middle" className="paso-2">90.000 por repartir</text>
            </g>
            {RESTO.map(({ marca, cifra, x, ancho, color }) => (
                <g key={marca} className="paso-3">
                    <rect x={x} y="38" width={ancho} height="36" className={color} />
                    <text x={x + ancho / 2} y="90" textAnchor="middle">{marca}</text>
                    <text x={x + ancho / 2} y="104" fontSize="9" textAnchor="middle">{cifra}</text>
                </g>
            ))}
            <text x="72" y="90" textAnchor="middle">A</text>
        </Lienzo>
    );
}
