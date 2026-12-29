import { Lienzo } from './Lienzo';

const MESES = [['Ene', 34], ['Feb', 40], ['Mar', 37], ['Abr', 42], ['May', 39]] as const;

export function RegistrarEvento() {
    return (
        <Lienzo nombre="registrar_evento" alto={140}>
            {MESES.map(([mes, alto], i) => (
                <g key={mes}>
                    <rect x={14 + i * 36} y={106 - alto} width="28" height={alto} rx="2" className="fill-primary" />
                    <text x={28 + i * 36} y="119" textAnchor="middle" className="fill-gray">{mes}</text>
                </g>
            ))}
            <g className="paso-2 [--desde:translateY(-36px)]">
                <rect x="86" y="45" width="28" height="22" rx="2" className="fill-gold" />
                <text x="100" y="40" textAnchor="middle" fontWeight="bold">+5.000</text>
            </g>
            <text x="100" y="135" textAnchor="middle">Colocación</text>
            <rect x="232" y="26" width="60" height="80" rx="4" className="fill-white stroke-gray" />
            <rect x="234" y="70" width="56" height="34" className="fill-accent" />
            <rect x="234" y="48" width="56" height="22" className="paso-3 [--desde:scaleY(0)] origin-bottom fill-gold" />
            <text x="262" y="135" textAnchor="middle">Inventario</text>
        </Lienzo>
    );
}
