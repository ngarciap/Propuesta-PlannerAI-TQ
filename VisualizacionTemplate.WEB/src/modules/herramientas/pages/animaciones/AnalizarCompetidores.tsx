import { Lienzo } from './Lienzo';

const LINEAS = [
    { puntos: '20,78 75,72 130,60 185,46 240,24', color: 'stroke-primary', grosor: 3 },
    { puntos: '20,66 75,70 130,68 185,74 240,76', color: 'stroke-gray', grosor: 1.5 },
    { puntos: '20,88 75,92 130,98 185,102 240,108', color: 'stroke-lite', grosor: 1.5 },
];

export function AnalizarCompetidores() {
    return (
        <Lienzo nombre="analizar_competidores" alto={140}>
            <path d="M20 8v112h286" fill="none" className="stroke-lite" />
            <text x="20" y="135" className="fill-gray">Hace 12 meses</text>
            <text x="240" y="135" textAnchor="middle" className="fill-gray">Hoy</text>
            <g className="paso-2 [--opacidad:1] [--desde:scaleY(0.08)] origin-center">
                {LINEAS.map(({ puntos, color, grosor }) => (
                    <polyline key={puntos} points={puntos} fill="none" strokeWidth={grosor} vectorEffect="non-scaling-stroke" className={color} />
                ))}
            </g>
            <g className="paso-3">
                <circle cx="240" cy="24" r="5" className="fill-primary" />
                <text x="250" y="22" fontWeight="bold" className="fill-primary">+2,0 pp</text>
                <text x="250" y="36">El que más</text>
                <text x="250" y="48">gana</text>
            </g>
        </Lienzo>
    );
}
