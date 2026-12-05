export interface HealthCheck {
  id?: number;
  timestamp: string;      // ISO 8601
  mode?: 'BACK_MOCK' | 'BACK_DB';     // solo en el ping autenticado
  authDisabled?: boolean;             // solo en el ping autenticado
  dbConnected: boolean;
  dbError?: string;                   // solo en el ping autenticado: SQLSTATE y causa típica
  message: string;
}
