import { Lienzo } from './Lienzo';

const MESES = [
    { mes: 'Ene', som: '2,9 %', paso: 'paso-2' },
    { mes: 'Feb', som: '3,0 %', paso: 'paso-2' },
    { mes: 'Mar', som: '3,1 %', paso: 'paso-3' },
    { mes: '…', som: '', paso: 'paso-3' },
    { mes: 'Dic', som: '4,0 %', paso: 'paso-4' },
];
const ALTOS = [36, 43, 50, 60, 76];

export function AjustarGradual() {
    return (
        <Lienzo nombre="ajustar_gradual" alto={150}>
            <g className="paso-1">
                <rect x="14" y="2" width="196" height="22" rx="11" className="fill-primary-soft" />
                <text x="26" y="17">«Cierre el año en 4 % de SOM»</text>
            </g>
            <rect x="14" y="85" width="42" height="29" rx="2" className="fill-gray" />
            <text x="35" y="79" textAnchor="middle">2,8 %</text>
            <text x="35" y="128" textAnchor="middle">Oct</text>
            <text x="35" y="142" fontSize="9" textAnchor="middle">Último real</text>
            {MESES.map(({ mes, som, paso }, i) => (
                <g key={mes}>
                    <g className={paso}>
                        <rect x={66 + i * 50} y={114 - ALTOS[i]} width="42" height={ALTOS[i]} rx="2" className={mes === 'Dic' ? 'fill-primary' : 'fill-accent'} />
                        <text x={87 + i * 50} y={108 - ALTOS[i]} textAnchor="middle" fontWeight={mes === 'Dic' ? 'bold' : undefined}>{som}</text>
                    </g>
                    <text x={87 + i * 50} y="128" textAnchor="middle">{mes}</text>
                </g>
            ))}
            <text x="187" y="142" fontSize="9" textAnchor="middle" className="paso-4">+0,1 puntos cada mes</text>
        </Lienzo>
    );
}
