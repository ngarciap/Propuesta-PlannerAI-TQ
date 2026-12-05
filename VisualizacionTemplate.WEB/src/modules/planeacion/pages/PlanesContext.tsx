import { useState, type ReactNode } from 'react';
import { PlanesContext, type Planes } from './usePlanes';

export function PlanesProvider({ children }: { children: ReactNode }) {
    const estado = useState<Planes>({});
    return <PlanesContext.Provider value={estado}>{children}</PlanesContext.Provider>;
}
