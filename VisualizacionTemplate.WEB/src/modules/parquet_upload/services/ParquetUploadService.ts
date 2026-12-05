import { BaseRepository } from '../../../core/repository/BaseRepository';
import { requestJson } from '../../../shared/services/api.helper';
import type { UploadResponse, RawDataResponse } from '../types/parquet_upload.types';

class ParquetUploadRepository extends BaseRepository<never> {
  constructor() {
    super('ParquetUpload');
  }

  async uploadFlatFile(file: File): Promise<UploadResponse> {
    return this.subir<UploadResponse>('cargar-base', { archivo: file });
  }

  async getRawData(): Promise<RawDataResponse> {
    return requestJson<RawDataResponse>(`${this.baseUrl}/datos-crudos`, {
      method: 'GET',
      headers: this.getAuthHeaders(),
    });
  }
}

export const parquetUploadService = new ParquetUploadRepository();
