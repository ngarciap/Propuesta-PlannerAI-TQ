import type { ReactNode } from 'react';

export function Lienzo({ nombre, alto, children }: { nombre: string; alto: number; children: ReactNode }) {
    return (
        <svg viewBox={`0 0 320 ${alto}`} fontSize="11" aria-hidden="true" data-testid={`animacion-${nombre}`} className="w-full max-w-md mx-auto fill-primary-fore">
            {children}
        </svg>
    );
}
