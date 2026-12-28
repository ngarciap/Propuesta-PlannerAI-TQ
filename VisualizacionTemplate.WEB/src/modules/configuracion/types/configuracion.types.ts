export interface Corte {
    /** Mes fijado (AAAA-MM); null es automático: rige el último real cargado. */
    periodo: string | null;
    vigente: string;
    ultimo_real: string;
    disponibles: string[];
    version: number;
    se_puede_guardar: boolean;
    actualizado_por: string | null;
    actualizado_en: string | null;
}
