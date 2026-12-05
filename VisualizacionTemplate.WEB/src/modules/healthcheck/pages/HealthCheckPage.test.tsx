import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { healthCheckService } from '../services/HealthCheckService';
import type { HealthCheck } from '../types/healthcheck.types';
import HealthCheckPage from './HealthCheckPage';

const PING: HealthCheck = {
    timestamp: '2026-10-09T10:00:00',
    mode: 'BACK_MOCK',
    authDisabled: true,
    dbConnected: false,
    message: 'Ping público exitoso',
};

describe('HealthCheckPage', () => {
    beforeEach(() => {
        vi.spyOn(healthCheckService, 'ping').mockResolvedValue(PING);
    });

    it('muestra ambos diagnósticos pendientes al cargar', () => {
        render(<HealthCheckPage />);

        expect(screen.getByTestId('healthcheck-status-public-idle')).toBeInTheDocument();
        expect(screen.getByTestId('healthcheck-status-auth-idle')).toBeInTheDocument();
    });

    it('muestra operativo y falla según la respuesta de cada endpoint', async () => {
        vi.spyOn(healthCheckService, 'pingAuth').mockRejectedValue(new Error('Token de autorización inválido o vencido'));
        render(<HealthCheckPage />);

        await userEvent.click(screen.getByTestId('healthcheck-run-all-button'));

        expect(await screen.findByTestId('healthcheck-status-public-success')).toBeInTheDocument();
        expect(screen.getByTestId('healthcheck-public-details')).toHaveTextContent('Ping público exitoso');
        expect(screen.getByTestId('healthcheck-public-details')).not.toHaveTextContent('Modo de Datos');
        expect(screen.getByTestId('healthcheck-status-auth-error')).toBeInTheDocument();
        expect(screen.getByTestId('healthcheck-auth-error')).toHaveTextContent('Token de autorización inválido o vencido');
    });

    it('muestra la causa de la falla de conexión solo en el ping autenticado', async () => {
        const causa = '08001: servidor inalcanzable o certificado rechazado';
        vi.spyOn(healthCheckService, 'pingAuth').mockResolvedValue({ ...PING, mode: 'BACK_DB', dbError: causa });
        render(<HealthCheckPage />);

        await userEvent.click(screen.getByTestId('healthcheck-run-all-button'));

        expect(await screen.findByTestId('healthcheck-db-error')).toHaveTextContent(causa);
        expect(screen.getByTestId('healthcheck-public-details')).not.toHaveTextContent(causa);
    });
});
