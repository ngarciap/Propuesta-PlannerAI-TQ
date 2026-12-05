import { useState } from 'react';
import ReactECharts from 'echarts-for-react';
import type { EChartsOption } from 'echarts';
import { GRAY_FORE, PRIMARY } from '../../shared/constants/colors';

interface ChartProps {
    option: EChartsOption;
    loading?: boolean;
    vacio?: boolean;
    className?: string;
    'data-testid'?: string;
}

export function Chart({ option, loading = false, vacio = false, className = 'h-80', 'data-testid': testId }: ChartProps) {
    const firma = JSON.stringify(option);
    const [dibujada, setDibujada] = useState<string | null>(null);
    const fuente = getComputedStyle(document.body).fontFamily;
    const estado = loading || dibujada !== firma ? 'cargando' : vacio ? 'vacio' : 'listo';

    return (
        <div
            className={`w-full overflow-hidden rounded-xl border border-gray-soft bg-white shadow-sm ${className}`}
            data-testid={testId}
            data-estado={estado}
            aria-busy={estado === 'cargando'}
        >
            <ReactECharts
                option={{ ...option, textStyle: { fontFamily: fuente, ...option.textStyle } }}
                style={{ height: '100%', width: '100%' }}
                opts={{ renderer: 'svg' }}
                showLoading={loading}
                loadingOption={{ text: 'Cargando…', color: PRIMARY, textColor: GRAY_FORE, fontFamily: fuente, maskColor: 'rgba(255,255,255,0.8)' }}
                onEvents={{ finished: () => setDibujada(firma) }}
                notMerge
                lazyUpdate
            />
        </div>
    );
}
