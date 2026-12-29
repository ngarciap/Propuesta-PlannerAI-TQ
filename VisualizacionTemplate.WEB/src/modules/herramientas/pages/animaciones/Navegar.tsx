import { Lienzo } from './Lienzo';

const MENU = ['Gráfica', 'SOMóvil', 'Tabla'];
const BARRAS = [28, 44, 36, 58, 50, 70];

export function Navegar() {
    return (
        <Lienzo nombre="navegar" alto={180}>
            <g className="paso-1">
                <circle cx="18" cy="17" r="12" className="fill-primary" />
                <rect x="15" y="9" width="6" height="10" rx="3" className="fill-white" />
                <path d="M12 16a6 6 0 0 0 12 0M18 22v3" fill="none" strokeWidth="1.5" className="stroke-white" />
                <rect x="38" y="5" width="196" height="24" rx="12" className="fill-primary-soft" />
                <text x="50" y="21">«Llévame a la gráfica de Ecuador»</text>
            </g>
            <rect x="1" y="38" width="318" height="141" rx="8" className="fill-white stroke-lite" />
            <path d="M84 38v141" className="stroke-lite" />
            <rect x="8" y="48" width="69" height="22" rx="5" className="paso-2 [--opacidad:1] [--desde:translateY(56px)] fill-primary-soft" />
            {MENU.map((nombre, i) => <text key={nombre} x="16" y={63 + i * 28}>{nombre}</text>)}
            <g className="sale-2">
                {[0, 1, 2, 3].flatMap((fila) => [0, 1, 2, 3].map((columna) => (
                    <rect key={`${fila}-${columna}`} x={98 + columna * 53} y={82 + fila * 22} width="47" height="16" rx="2"
                        className={fila === 0 ? 'fill-primary-soft' : 'fill-gray-soft'} />
                )))}
            </g>
            <g className="paso-3">
                <rect x="98" y="48" width="64" height="20" rx="10" className="fill-primary" />
                <text x="130" y="62" textAnchor="middle" className="fill-white">Ecuador</text>
            </g>
            {BARRAS.map((alto, i) => (
                <rect key={i} x={102 + i * 35} y={168 - alto} width="22" height={alto} rx="2" className="paso-4 [--desde:scaleY(0)] origin-bottom fill-primary" />
            ))}
        </Lienzo>
    );
}
