import { esCifra, etiquetaMes, indiceDeCompetidor, leerCifra, mostrarCifra } from '../services/grafica';
import type { FilaGrafica, Grafica, GrupoGrafica } from '../types/planeacion.types';
import { Celda, PENDIENTE } from './Cuadricula';
import type { VariableSoMovil } from './TablaSoMovil';

const VARIABLE: Partial<Record<GrupoGrafica, VariableSoMovil>> = {
    escenario: 'mercado', obj_escenario: 'participacion',
};
const FONDO_PLANEADO: Partial<Record<GrupoGrafica, string>> = {
    escenario: 'bg-somovil-mercado-mes', obj_escenario: 'bg-somovil-participacion-mes',
};
const BARRA = 'h-[0.42cqw] w-[0.42cqw]';
const LINEA = 'h-[2px] w-[0.42cqw]';
const ROMBO = 'h-[0.34cqw] w-[0.34cqw] rotate-45';
const SIMBOLO: Partial<Record<GrupoGrafica, string>> = {
    real: `${BARRA} bg-grafica-real`,
    ppto: `${BARRA} bg-grafica-ppto`,
    escenario: `${BARRA} bg-grafica-escenario`,
    normalizada: `${LINEA} bg-grafica-normalizada`,
    tq: `${LINEA} bg-grafica-tq`,
    obj_ppto: `${ROMBO} bg-grafica-tq`,
    obj_escenario: `${ROMBO} bg-grafica-obj-escenario`,
    forecast: `${BARRA} bg-grafica-forecast`,
    obj_forecast: `${ROMBO} bg-grafica-obj-forecast`,
};
const FONDO_COMPETIDOR = [
    'bg-grafica-serie-1', 'bg-grafica-serie-2', 'bg-grafica-serie-3', 'bg-grafica-serie-4', 'bg-grafica-serie-5',
    'bg-grafica-serie-6', 'bg-grafica-serie-7', 'bg-grafica-serie-8', 'bg-grafica-serie-9', 'bg-grafica-serie-10',
];
const DESVANECER = 'transition-[opacity,visibility] duration-1000 *:transition-colors *:duration-1000 motion-reduce:transition-none motion-reduce:*:transition-none';
const BORDE = 'border border-grafica-real';
const CELDA = `${BORDE} h-[1.12cqw] p-0 text-center whitespace-nowrap`;

const idDe = (f: FilaGrafica) => (f.grupo === 'tq' || f.grupo === 'competidor' ? f.nombre.toLowerCase().replace(/\s+/g, '-') : f.grupo);

interface TablaGraficaProps {
    grafica: Grafica;
    conForecast: boolean;
    fijadosDe: (variable: VariableSoMovil) => Set<number>;
    pendientesDe: (variable: VariableSoMovil) => Set<number>;
    onEditar: (variable: VariableSoMovil, mes: number, valor: number | null) => void;
}

export function TablaGrafica({ grafica, conForecast, fijadosDe, pendientesDe, onEditar }: TablaGraficaProps) {
    const simbolo = (f: FilaGrafica) => (f.grupo === 'competidor'
        ? `${LINEA} ${FONDO_COMPETIDOR[indiceDeCompetidor(grafica.filas, f)]}`
        : SIMBOLO[f.grupo] ?? '');

    // Las filas del forecast ocultas guardan su lugar: si la tabla cambiara de alto, la gráfica se redimensionaría y cortaría su animación.
    const claseForecast = `${DESVANECER} ${conForecast ? '' : 'invisible opacity-0 *:border-transparent'}`;

    const celdaDeMes = (f: FilaGrafica, periodo: string, i: number) => {
        const testId = `grafica-${idDe(f)}-${periodo}`;
        const variable = VARIABLE[f.grupo];
        if (!f.editable || !variable || !periodo.startsWith(String(grafica.ano + 1))) {
            return <td key={periodo} data-testid={testId} className={CELDA}>{mostrarCifra(f.mensual[i], f.grupo)}</td>;
        }
        const mes = Number(periodo.slice(5));
        const pendiente = pendientesDe(variable).has(mes);
        const estado = pendiente ? ' · sin guardar' : fijadosDe(variable).has(mes) ? ' · fijado' : '';
        return (
            <Celda key={periodo} testId={testId} variable={variable} valor={f.mensual[i]} editable compacta base={CELDA} clase={pendiente ? PENDIENTE : ''}
                navegacion={{ columna: periodo, siguiente: 'derecha' }}
                titulo={`${f.nombre} ${etiquetaMes(periodo)}${esCifra(f.grupo) ? '' : ' (%)'}${estado}`}
                formato={{ mostrar: (v) => mostrarCifra(v, f.grupo), leer: (t) => leerCifra(t, f.grupo) }}
                onCambiar={(v) => onEditar(variable, mes, v)} />
        );
    };

    return (
        <table data-testid="grafica-tabla" className="w-[96.14%] table-fixed border-collapse text-[0.73cqw] leading-none text-black">
            <colgroup>
                <col className="w-[9.881%]" />
                {Array.from({ length: grafica.anos.length + 1 + grafica.periodos.length }, (_, i) => <col key={i} />)}
            </colgroup>
            <thead>
                <tr>
                    <td />
                    {grafica.anos.map((a) => <th key={a} scope="col" className={`${BORDE} h-[2.24cqw] font-normal leading-tight`}>Año<br />{a}</th>)}
                    <td className={BORDE} />
                    {grafica.periodos.map((p) => {
                        const [mes, ano] = etiquetaMes(p).split('-');
                        return <th key={p} scope="col" className={`${BORDE} h-[2.24cqw] font-normal leading-tight`}>{mes}-<br />{ano}</th>;
                    })}
                </tr>
            </thead>
            <tbody>
                {[...grafica.filas, ...grafica.forecast].map((f) => (
                    <tr key={idDe(f)} data-testid={`grafica-fila-${idDe(f)}`} className={`${FONDO_PLANEADO[f.grupo] ?? 'bg-white'} ${grafica.forecast.includes(f) ? claseForecast : ''}`}>
                        <th scope="row" className={`${BORDE} sticky left-0 z-10 h-[1.12cqw] overflow-hidden bg-inherit p-0 text-left font-normal whitespace-nowrap`}>
                            <span className="flex items-center gap-[0.1cqw]">
                                <span aria-hidden="true" className="flex w-[0.45cqw] shrink-0 justify-center"><span className={simbolo(f)} /></span>
                                {f.nombre}
                            </span>
                        </th>
                        {grafica.anos.map((a, i) => (
                            <td key={a} data-testid={`grafica-${idDe(f)}-${a}`} className={CELDA}>{mostrarCifra(f.anual[i], f.grupo)}</td>
                        ))}
                        <td className={BORDE} />
                        {grafica.periodos.map((p, i) => celdaDeMes(f, p, i))}
                    </tr>
                ))}
            </tbody>
        </table>
    );
}
