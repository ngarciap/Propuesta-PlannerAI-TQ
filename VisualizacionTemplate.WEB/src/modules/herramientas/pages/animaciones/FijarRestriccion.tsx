import { Lienzo } from './Lienzo';

const MESES = [30, 34, 42, 38, 46, 40, 36, 44, 50, 46, 56, 62];

export function FijarRestriccion() {
    return (
        <Lienzo nombre="fijar_restriccion" alto={140}>
            <g className="paso-1">
                <rect x="14" y="6" width="292" height="26" rx="5" className="fill-primary" />
                <text x="160" y="23" textAnchor="middle" className="fill-white">Meta del año: 12.000</text>
            </g>
            {MESES.map((alto, i) => (
                <g key={i}>
                    <rect x={15 + i * 24.5} y={120 - alto} width="20" height={alto} rx="2" className="paso-2 [--desde:translateY(-60px)_scaleY(0.3)] fill-primary" />
                    <text x={25 + i * 24.5} y="134" textAnchor="middle" className="fill-gray">{'EFMAMJJASOND'[i]}</text>
                </g>
            ))}
            <text x="14" y="50" className="paso-3">Repartida según la estacionalidad</text>
        </Lienzo>
    );
}
