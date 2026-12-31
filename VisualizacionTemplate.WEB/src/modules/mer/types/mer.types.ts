export interface Columna {
    nombre: string;
    tipo: string;
    obligatoria: boolean;
    es_pk: boolean;
    referencia: string | null;
}

export interface Tabla {
    nombre: string;
    filas: number | null;
    columnas: Columna[];
}

export interface Esquema {
    tablas: Tabla[] | null;
    base_plana: Tabla | null;
}
