import { useState } from 'react';
import { Icon } from '../../../components/Common/Icon';
import { healthCheckService } from '../services/HealthCheckService';
import type { HealthCheck } from '../types/healthcheck.types';

interface CheckState {
  status: 'idle' | 'loading' | 'success' | 'error';
  data: HealthCheck | null;
  errorMsg: string | null;
}

export default function HealthCheckPage() {
  const [pingState, setPingState] = useState<CheckState>({
    status: 'idle',
    data: null,
    errorMsg: null,
  });

  const [pingAuthState, setPingAuthState] = useState<CheckState>({
    status: 'idle',
    data: null,
    errorMsg: null,
  });

  const handlePing = async () => {
    setPingState((prev) => ({ ...prev, status: 'loading', errorMsg: null }));
    try {
      const response = await healthCheckService.ping();
      setPingState({
        status: 'success',
        data: response,
        errorMsg: null,
      });
    } catch (err) {
      setPingState({
        status: 'error',
        data: null,
        errorMsg: (err instanceof Error && err.message) || 'Error al conectar con el endpoint público.',
      });
    }
  };

  const handlePingAuth = async () => {
    setPingAuthState((prev) => ({ ...prev, status: 'loading', errorMsg: null }));
    try {
      const response = await healthCheckService.pingAuth();
      setPingAuthState({
        status: 'success',
        data: response,
        errorMsg: null,
      });
    } catch (err) {
      setPingAuthState({
        status: 'error',
        data: null,
        errorMsg: (err instanceof Error && err.message) || 'Error al conectar con el endpoint autenticado.',
      });
    }
  };

  const handleRunAll = async () => {
    await Promise.all([handlePing(), handlePingAuth()]);
  };

  const renderStatusBadge = (state: CheckState, idPrefix: string) => {
    switch (state.status) {
      case 'loading':
        return (
          <span
            data-testid={`healthcheck-status-${idPrefix}-loading`}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-primary-pale text-primary animate-pulse border border-primary-soft"
          >
            <Icon name="sync" size={16} className="animate-spin" />
            Ejecutando...
          </span>
        );
      case 'success':
        return (
          <span
            data-testid={`healthcheck-status-${idPrefix}-success`}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-success-soft text-success border border-success-soft"
          >
            <Icon name="check_circle" size={16} />
            Operativo
          </span>
        );
      case 'error':
        return (
          <span
            data-testid={`healthcheck-status-${idPrefix}-error`}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-error-soft text-red border border-error-soft"
          >
            <Icon name="error" size={16} />
            Falla
          </span>
        );
      case 'idle':
      default:
        return (
          <span
            data-testid={`healthcheck-status-${idPrefix}-idle`}
            className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-gray-soft text-gray border border-gray-soft"
          >
            <Icon name="hourglass_empty" size={16} />
            Pendiente
          </span>
        );
    }
  };

  return (
    <div
      data-testid="healthcheck-page-container"
      className="p-6 max-w-6xl mx-auto space-y-6 animate-fadeIn"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-gray-soft">
        <div>
          <h1
            data-testid="healthcheck-title"
            className="text-3xl font-extrabold text-gray-fore tracking-tight"
          >
            Diagnóstico de Sistema (HealthCheck)
          </h1>
          <p className="text-gray text-sm mt-1">
            Prueba de humo end-to-end para validar servicios, autenticación y base de datos.
          </p>
        </div>
        <button
          data-testid="healthcheck-run-all-button"
          onClick={handleRunAll}
          className="flex items-center justify-center gap-2 bg-primary text-white font-semibold px-6 py-2.5 rounded-lg hover:bg-primary-deep active:scale-95 transition-all shadow-md hover:shadow-lg text-sm"
        >
          <Icon name="play_arrow" size={20} />
          Ejecutar Todo
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <div
          data-testid="healthcheck-panel-public"
          className="bg-white rounded-xl shadow-sm border border-gray-soft p-6 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-accent-pale text-accent">
                  <Icon name="public" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-fore">Endpoint Público</h3>
                  <span className="text-xs text-gray font-mono">GET /HealthCheck/ping</span>
                </div>
              </div>
              {renderStatusBadge(pingState, 'public')}
            </div>

            <p className="text-sm text-gray mb-6">
              Valida la disponibilidad básica del backend sin requerir credenciales de usuario. 
              Útil para diagnosticar conectividad y estado básico de ejecución en el servidor.
            </p>

            <div className="space-y-4">
              {pingState.status === 'success' && pingState.data && (
                <div
                  data-testid="healthcheck-public-details"
                  className="bg-gray-pale border border-gray-soft rounded-lg p-4 font-mono text-xs text-gray-fore space-y-2 overflow-x-auto"
                >
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">Timestamp:</span>
                    <span>{new Date(pingState.data.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">BD Conectada:</span>
                    <span className={`font-semibold ${pingState.data.dbConnected ? 'text-success' : 'text-red'}`}>
                      {pingState.data.dbConnected ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-gray-soft text-gray-deep">
                    <span className="font-semibold text-gray">Mensaje:</span> {pingState.data.message}
                  </div>
                </div>
              )}

              {pingState.status === 'error' && (
                <div
                  data-testid="healthcheck-public-error"
                  className="bg-error-soft border border-error-soft text-error-fore text-xs font-mono rounded-lg p-4 flex gap-2 items-start"
                >
                  <Icon name="warning" size={18} className="text-red flex-shrink-0" />
                  <div>
                    <span className="font-bold">Error del sistema:</span>
                    <p className="mt-1">{pingState.errorMsg}</p>
                  </div>
                </div>
              )}

              {pingState.status === 'idle' && (
                <div className="border border-dashed border-gray-soft rounded-lg p-8 text-center text-gray text-xs">
                  Diagnóstico pendiente de ejecución.
                </div>
              )}
            </div>
          </div>

          <button
            data-testid="healthcheck-public-run-button"
            onClick={handlePing}
            disabled={pingState.status === 'loading'}
            className="mt-6 w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-gray-pale border border-gray-soft hover:bg-gray-soft hover:border-lite font-semibold text-gray-fore text-sm disabled:opacity-50 disabled:pointer-events-none transition-colors active:scale-98"
          >
            <Icon name="refresh" size={18} className={pingState.status === 'loading' ? 'animate-spin' : ''} />
            Test Endpoint Público
          </button>
        </div>

        <div
          data-testid="healthcheck-panel-auth"
          className="bg-white rounded-xl shadow-sm border border-gray-soft p-6 flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-warning-soft text-warning">
                  <Icon name="vpn_key" size={24} />
                </div>
                <div>
                  <h3 className="font-bold text-gray-fore">Endpoint Autenticado</h3>
                  <span className="text-xs text-gray font-mono">GET /HealthCheck/pingauth</span>
                </div>
              </div>
              {renderStatusBadge(pingAuthState, 'auth')}
            </div>

            <p className="text-sm text-gray mb-6">
              Valida la capa de seguridad inyectando las credenciales Bearer (JWT) actuales del usuario.
              Permite validar si el token actual es decodificable por el backend.
            </p>

            <div className="space-y-4">
              {pingAuthState.status === 'success' && pingAuthState.data && (
                <div
                  data-testid="healthcheck-auth-details"
                  className="bg-gray-pale border border-gray-soft rounded-lg p-4 font-mono text-xs text-gray-fore space-y-2 overflow-x-auto"
                >
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">Timestamp:</span>
                    <span>{new Date(pingAuthState.data.timestamp).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">Modo de Datos:</span>
                    <span className="px-1.5 py-0.5 rounded bg-gray-soft text-gray-fore font-bold">
                      {pingAuthState.data.mode}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">Auth Desactivada:</span>
                    <span>{pingAuthState.data.authDisabled ? 'Sí' : 'No'}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-semibold text-gray">BD Conectada:</span>
                    <span className={`font-semibold ${pingAuthState.data.dbConnected ? 'text-success' : 'text-red'}`}>
                      {pingAuthState.data.dbConnected ? 'Conectado' : 'Desconectado'}
                    </span>
                  </div>
                  {pingAuthState.data.dbError && (
                    <div data-testid="healthcheck-db-error" className="flex justify-between gap-4">
                      <span className="font-semibold text-gray">Causa:</span>
                      <span className="text-error-fore text-right">{pingAuthState.data.dbError}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-gray-soft text-gray-deep">
                    <span className="font-semibold text-gray">Mensaje:</span> {pingAuthState.data.message}
                  </div>
                </div>
              )}

              {pingAuthState.status === 'error' && (
                <div
                  data-testid="healthcheck-auth-error"
                  className="bg-error-soft border border-error-soft text-error-fore text-xs font-mono rounded-lg p-4 flex gap-2 items-start"
                >
                  <Icon name="warning" size={18} className="text-red flex-shrink-0" />
                  <div>
                    <span className="font-bold">Error del sistema:</span>
                    <p className="mt-1">{pingAuthState.errorMsg}</p>
                  </div>
                </div>
              )}

              {pingAuthState.status === 'idle' && (
                <div className="border border-dashed border-gray-soft rounded-lg p-8 text-center text-gray text-xs">
                  Diagnóstico pendiente de ejecución.
                </div>
              )}
            </div>
          </div>

          <button
            data-testid="healthcheck-auth-run-button"
            onClick={handlePingAuth}
            disabled={pingAuthState.status === 'loading'}
            className="mt-6 w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-gray-pale border border-gray-soft hover:bg-gray-soft hover:border-lite font-semibold text-gray-fore text-sm disabled:opacity-50 disabled:pointer-events-none transition-colors active:scale-98"
          >
            <Icon name="refresh" size={18} className={pingAuthState.status === 'loading' ? 'animate-spin' : ''} />
            Test Endpoint Autenticado
          </button>
        </div>

      </div>

      <div
        data-testid="healthcheck-pedagogical-note"
        className="bg-warning-soft/50 border border-warning-soft rounded-xl p-5 text-gray-deep text-sm space-y-2.5"
      >
        <div className="flex items-center gap-2 text-warning-fore font-semibold">
          <Icon name="school" size={22} />
          Guía de Desarrollo: Arquitectura del Módulo
        </div>
        <p className="leading-relaxed">
          Para replicar este comportamiento en tus nuevos módulos de negocio, asegúrate de seguir los siguientes pasos definidos en los lineamientos:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 font-medium text-gray-fore">
          <li>
            Crea tu interfaz de TypeScript en <code className="bg-warning-soft/60 px-1 rounded">src/modules/tu-modulo/types/</code>.
          </li>
          <li>
            Crea tu repositorio extendiendo de <code className="bg-warning-soft/60 px-1 rounded">BaseRepository&lt;T&gt;</code> en <code className="bg-warning-soft/60 px-1 rounded">services/</code> y llamando a <code className="bg-warning-soft/60 px-1 rounded">super('TuEndpoint')</code> en el constructor.
          </li>
          <li>
            Implementa tus componentes y páginas mapeando los estados y controlando los loadings e información del API.
          </li>
          <li>
            Usa obligatoriamente <code className="bg-warning-soft/60 px-1 rounded">data-testid</code> en todas las etiquetas interactivas de tu interfaz de usuario.
          </li>
        </ul>
      </div>
    </div>
  );
}
