import { Lienzo } from './Lienzo';

const MARCAS = [
    { marca: 'A', antes: '500', despues: '500', x: 24, alto: 60, crece: '', color: 'fill-gray' },
    { marca: 'B', antes: '300', despues: '360', x: 124, alto: 43, crece: '[--desde:scaleY(0.83)]', color: 'fill-accent' },
    { marca: 'C', antes: '200', despues: '240', x: 224, alto: 29, crece: '[--desde:scaleY(0.83)]', color: 'fill-teal' },
];

export function DistribuirTotal() {
    return (
        <Lienzo nombre="distribuir_total" alto={150}>
            <g className="sale-2"><text x="160" y="16" textAnchor="middle">Total línea: 1.000</text></g>
            <g className="paso-2">
                <rect x="84" y="2" width="152" height="20" rx="5" className="fill-primary" />
                <text x="160" y="16" textAnchor="middle" className="fill-white">Total línea: 1.100</text>
            </g>
            {MARCAS.map(({ marca, antes, despues, x, alto, crece, color }) => (
                <g key={marca}>
                    <rect x={x} y={114 - alto} width="72" height={alto} rx="2" className={`${color} ${crece && `paso-3 [--opacidad:1] origin-bottom [transform-box:fill-box] ${crece}`}`} />
                    {antes === despues
                        ? <text x={x + 36} y={106 - alto} textAnchor="middle">{despues}</text>
                        : (
                            <>
                                <g className="sale-3"><text x={x + 36} y={106 - alto} textAnchor="middle">{antes}</text></g>
                                <text x={x + 36} y={106 - alto} textAnchor="middle" className="paso-3 font-bold">{despues}</text>
                            </>
                        )}
                    <text x={x + 36} y="128" textAnchor="middle">Marca {marca}</text>
                </g>
            ))}
            <text x="60" y="142" fontSize="9" textAnchor="middle" className="paso-1">Sin tocar</text>
            <text x="210" y="142" fontSize="9" textAnchor="middle" className="paso-4">+20 % cada una; el SOM se recalcula</text>
        </Lienzo>
    );
}
