import type { ReactNode } from 'react';
import { AsistenteContext, useEstadoAsistente } from './useAsistente';

export function AsistenteProvider({ children, guardarChats }: { children: ReactNode; guardarChats?: boolean }) {
    const estado = useEstadoAsistente(guardarChats);
    return <AsistenteContext.Provider value={estado}>{children}</AsistenteContext.Provider>;
}
