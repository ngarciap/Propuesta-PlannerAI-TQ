import type { ComponentType } from 'react';
import { AjustarGradual } from './animaciones/AjustarGradual';
import { AnalizarCompetidores } from './animaciones/AnalizarCompetidores';
import { CalcularCoberturaHistorica } from './animaciones/CalcularCoberturaHistorica';
import { CambiarModoCalculo } from './animaciones/CambiarModoCalculo';
import { DistribuirTotal } from './animaciones/DistribuirTotal';
import { EvaluarViabilidad } from './animaciones/EvaluarViabilidad';
import { FijarCeldas } from './animaciones/FijarCeldas';
import { FijarRestriccion } from './animaciones/FijarRestriccion';
import { Navegar } from './animaciones/Navegar';
import { RedistribuirMarcas } from './animaciones/RedistribuirMarcas';
import { RegistrarEvento } from './animaciones/RegistrarEvento';

export const DETALLES: Record<string, { explicacion: string; Animacion: ComponentType }> = {
    navegar: {
        explicacion: 'Lleva al Planner a otra pantalla con solo pedirlo en voz alta y deja puestos los filtros que nombre: país, línea, '
            + 'mercado, marca, tipo de venta, escenario o año. También muestra u oculta el forecast en la Gráfica y abre los dashboards '
            + 'de la Tabla. Si un nombre no coincide, propone opciones. Solo abre pantallas permitidas para su rol y no cambia cifras '
            + 'del plan. Funciona con «Hablar», en Chrome y Edge.',
        Animacion: Navegar,
    },
    analizar_competidores: {
        explicacion: 'Compara la participación de cada competidor al inicio y al final de los últimos 12 meses y señala cuál gana más. '
            + 'Muestra el gráfico de participación por competidor. Sirve para saber quién presiona el mercado antes de fijar su meta. '
            + 'No cambia el plan.',
        Animacion: AnalizarCompetidores,
    },
    calcular_cobertura_historica: {
        explicacion: 'Calcula la cobertura de una marca en los últimos 6 meses: cuánto se coloca por cada unidad que se evacúa. Con 1,10 '
            + 'se coloca 10 % más de lo que se evacúa. La muestra junto al rango histórico de días de inventario. Solo la sugiere; para '
            + 'usarla, pida «aplica la cobertura histórica».',
        Animacion: CalcularCoberturaHistorica,
    },
    evaluar_viabilidad: {
        explicacion: 'Dice si el plan del año siguiente es viable. Compara los ritmos, el crecimiento y la mensualización con la historia y con los '
            + 'escenarios anteriores, y la participación con su techo: el máximo histórico menos lo que ganaron los competidores. Muestra '
            + 'también las diferencias contra el forecast y abre la pantalla Viabilidad con los datos. Es una alerta: no cambia el plan.',
        Animacion: EvaluarViabilidad,
    },
    fijar_celdas: {
        explicacion: 'Pone en el plan las cifras que usted pida de mercado, participación, evacuación o cobertura: por mes, por trimestre o '
            + 'para el año. En mercado y evacuación reparte el total entre los meses abiertos, y desde SOMóvil y la Gráfica también acepta '
            + 'un crecimiento. El cambio queda en amarillo hasta «Guardar» y se puede revertir.',
        Animacion: FijarCeldas,
    },
    fijar_restriccion: {
        explicacion: 'Fija una meta para el año, un trimestre o el resto del año y la reparte entre los meses que no estén fijados. Usted '
            + 'elige cómo: según la estacionalidad, según el forecast o en partes iguales. También aplica la cobertura histórica de una marca.',
        Animacion: FijarRestriccion,
    },
    redistribuir_marcas: {
        explicacion: 'Usted fija la evacuación de las marcas foco y el total de la línea, y las demás marcas reciben lo que queda. El reparto '
            + 'sigue el peso de los últimos 12 meses o la proporción del forecast. Si las marcas foco superan el total, avisa y no cambia nada.',
        Animacion: RedistribuirMarcas,
    },
    distribuir_total: {
        explicacion: 'Cambia el mercado total de la línea, o la evacuación total de la línea, de un mercado o de una marca en todos sus mercados. '
            + 'Reparte el cambio según el peso que cada parte tiene hoy en el plan y recalcula el SOM de cada marca. Puede dejar marcas o '
            + 'mercados sin tocar: la diferencia va a los demás. Si solo cambia el mercado, la evacuación se mantiene.',
        Animacion: DistribuirTotal,
    },
    ajustar_gradual: {
        explicacion: 'Usted dice con qué cifra cierra diciembre y los meses llegan a ella de a poco. En participación y cobertura parte del último '
            + 'mes real y cambia lo mismo cada mes. En mercado y evacuación reparte el ajuste sobre la cifra actual de cada mes, cada vez '
            + 'mayor, para conservar la estacionalidad. También sirve para bajar.',
        Animacion: AjustarGradual,
    },
    cambiar_modo_calculo: {
        explicacion: 'Evacuación es mercado por participación, así que no se pueden fijar las tres. Esta herramienta elige cuál se calcula '
            + 'para una marca: la participación o la evacuación. Se aplica a todos los meses abiertos o solo a los que indique.',
        Animacion: CambiarModoCalculo,
    },
    registrar_evento: {
        explicacion: 'Registra un llenado de piscina u otro evento comercial de una marca, con su mes y su monto. El monto se suma a la '
            + 'colocación de ese mes y al inventario; la evacuación no cambia.',
        Animacion: RegistrarEvento,
    },
};
