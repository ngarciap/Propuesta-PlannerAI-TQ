import { Lienzo } from './Lienzo';

const MESES = [['Ene', '420'], ['Feb', '435'], ['Mar', '500'], ['Abr', '460']];

export function FijarCeldas() {
    return (
        <Lienzo nombre="fijar_celdas" alto={130}>
            <g className="paso-1">
                <rect x="14" y="4" width="118" height="24" rx="12" className="fill-primary-soft" />
                <text x="26" y="20">«Pon marzo en 500»</text>
            </g>
            {MESES.map(([mes, valor], i) => (
                <g key={mes}>
                    <rect x={14 + i * 73} y="42" width="73" height="22" className="fill-primary-soft stroke-lite" />
                    <text x={50 + i * 73} y="57" textAnchor="middle">{mes}</text>
                    <rect x={14 + i * 73} y="64" width="73" height="26" className="fill-white stroke-lite" />
                    {mes !== 'Mar' && <text x={50 + i * 73} y="81" textAnchor="middle">{valor}</text>}
                </g>
            ))}
            <text x="196" y="81" textAnchor="middle" className="sale-2">450</text>
            <g className="paso-2">
                <rect x="160" y="64" width="73" height="26" className="fill-pending-soft stroke-lite" />
                <text x="196" y="81" textAnchor="middle" fontWeight="bold">500</text>
            </g>
            <g className="paso-3">
                <rect x="224" y="102" width="82" height="24" rx="5" className="fill-primary" />
                <text x="265" y="118" textAnchor="middle" className="fill-white">Guardar (1)</text>
            </g>
        </Lienzo>
    );
}
