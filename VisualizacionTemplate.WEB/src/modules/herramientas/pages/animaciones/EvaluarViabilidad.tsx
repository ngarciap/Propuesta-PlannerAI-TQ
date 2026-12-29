import { Lienzo } from './Lienzo';

export function EvaluarViabilidad() {
    return (
        <Lienzo nombre="evaluar_viabilidad" alto={130}>
            <rect x="80" y="64" width="110" height="16" className="fill-success" />
            <rect x="190" y="64" width="50" height="16" className="fill-gold" />
            <rect x="240" y="64" width="66" height="16" className="fill-red" />
            <path d="M190 48v40" strokeWidth="2" className="stroke-primary-fore" />
            <text x="190" y="102" textAnchor="middle">Techo 16 %</text>
            <g className="paso-3 [--opacidad:1] [--desde:translateX(-58px)]">
                <g className="paso-2 [--opacidad:1] [--desde:translateX(-72px)]">
                    <path d="M266 58l7 0l-7 9l-7-9z" className="fill-primary-fore" />
                    <text x="266" y="50" textAnchor="middle">Meta</text>
                </g>
            </g>
            <rect x="14" y="8" width="38" height="112" rx="19" className="fill-gray-fore" />
            <circle cx="33" cy="30" r="13" className="fill-gray" />
            <circle cx="33" cy="64" r="13" className="fill-gray" />
            <circle cx="33" cy="98" r="13" className="fill-gray" />
            <g className="sale-2">
                <circle cx="33" cy="98" r="13" className="fill-success" />
                <text x="80" y="24" fontWeight="bold">Alcanzable</text>
            </g>
            <g className="sale-3">
                <g className="paso-2">
                    <circle cx="33" cy="64" r="13" className="fill-gold" />
                    <text x="80" y="24" fontWeight="bold">Exigente</text>
                </g>
            </g>
            <g className="paso-3">
                <circle cx="33" cy="30" r="13" className="fill-red" />
                <text x="80" y="24" fontWeight="bold">Poco alcanzable</text>
            </g>
        </Lienzo>
    );
}
