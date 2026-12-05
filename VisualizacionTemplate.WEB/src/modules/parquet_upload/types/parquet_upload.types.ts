export interface UploadResponse {
  filas: number;
  columnas: string[];
}

export interface RawDataResponse {
  filas: Record<string, unknown>[];
  columnas: string[];
  total: number;
}
