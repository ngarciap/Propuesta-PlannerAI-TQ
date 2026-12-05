import type { ReactNode } from 'react';
import { AsistenteContext, useEstadoAsistente } from './useAsistente';

export function AsistenteProvider({ children }: { children: ReactNode }) {
    const estado = useEstadoAsistente();
    return <AsistenteContext.Provider value={estado}>{children}</AsistenteContext.Provider>;
}
