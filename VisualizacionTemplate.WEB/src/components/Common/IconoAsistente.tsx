interface IconoAsistenteProps {
    size?: number;
}

export function IconoAsistente({ size = 24 }: IconoAsistenteProps) {
    return (
        <svg data-testid="icono-asistente" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 4H7a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-5" />
            <path d="M7.5 16l2-5.5 2 5.5M8.2 14.2h2.6M14.5 10.5v5.5" />
            <path d="M18 2.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor" strokeWidth={1} />
        </svg>
    );
}
