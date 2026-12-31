import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { merService } from '../services/merService';
import type { Columna, Esquema } from '../types/mer.types';
import MerPage from './MerPage';

const columna = (nombre: string, extra: Partial<Columna> = {}): Columna =>
    ({ nombre, tipo: 'bigint', obligatoria: false, es_pk: false, referencia: null, ...extra });

const ESQUEMA: Esquema = {
    tablas: [{
        nombre: 'DETALLE', filas: 1200,
        columnas: [columna('ID', { es_pk: true, obligatoria: true }), columna('PLAN_ID', { referencia: 'PLANES.ID', obligatoria: true }), columna('NOTA')],
    }],
    base_plana: { nombre: 'base_plana.parquet', filas: 10, columnas: [columna('mercado_real', { tipo: 'double' })] },
};

describe('MerPage', () => {
    beforeEach(() => vi.restoreAllMocks());

    it('CA-13-01 RN-163 muestra cada tabla con sus filas, llaves, tipos y obligatorias', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockResolvedValue(ESQUEMA);
        render(<MerPage />);

        const tabla = within(await screen.findByTestId('mer-tabla-DETALLE'));
        expect(tabla.getByText('3 columnas · 1.200 filas')).toBeInTheDocument();
        expect(within(tabla.getByTestId('mer-columna-ID')).getByLabelText('Llave primaria')).toBeInTheDocument();
        const foranea = tabla.getByTestId('mer-columna-PLAN_ID');
        expect(foranea).toHaveTextContent('→ PLANES.ID');
        expect(within(foranea).getByLabelText('Obligatoria')).toBeInTheDocument();
        expect(within(tabla.getByTestId('mer-columna-NOTA')).queryByRole('img')).not.toBeInTheDocument();
        expect(screen.getByTestId('mer-base-plana')).toHaveTextContent('mercado_realdouble');
    });

    it('CA-13-02 sin SQL Server lo avisa y muestra la base plana', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockResolvedValue({ ...ESQUEMA, tablas: null });
        render(<MerPage />);

        expect(await screen.findByTestId('mer-sin-sql')).toBeInTheDocument();
        expect(screen.getByTestId('mer-tabla-base_plana.parquet')).toBeInTheDocument();
    });

    it('tras un error, Recargar vuelve a consultar', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue({ ...ESQUEMA, base_plana: null });
        render(<MerPage />);

        expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
        await userEvent.click(screen.getByTestId('mer-recargar'));

        expect(await screen.findByTestId('mer-tabla-DETALLE')).toBeInTheDocument();
        expect(screen.getByTestId('mer-sin-base-plana')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
