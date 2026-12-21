export interface Herramienta {
    nombre: string;
    familia: string;
    descripcion: string;
    estado: 'disponible' | 'planeada';
}

export interface Catalogo {
    total: number;
    disponibles: number;
    planeadas: number;
    herramientas: Herramienta[];
}
