import { BaseRepository } from '../../../core/repository/BaseRepository';
import type { UploadResponse } from '../types/parquet_upload.types';

class ParquetUploadRepository extends BaseRepository<never> {
  constructor() {
    super('ParquetUpload');
  }

  async uploadFlatFile(file: File): Promise<UploadResponse> {
    return this.subir<UploadResponse>('cargar-base', { archivo: file });
  }
}

export const parquetUploadService = new ParquetUploadRepository();
