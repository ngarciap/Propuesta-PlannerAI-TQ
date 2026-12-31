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
    }, { nombre: 'PLANES', filas: 1, columnas: [columna('ID', { es_pk: true })] }],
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
    });

    it('CA-13-04 RN-163 dibuja una flecha por llave foránea y nombra las tablas sin relaciones', async () => {
        const dimension = (nombre: string) => ({ nombre, filas: 1, columnas: [columna('ID', { es_pk: true }), columna('NOMBRE')] });
        vi.spyOn(merService, 'obtenerEsquema').mockResolvedValue({ tablas: [
            dimension('DIM_PAIS'), dimension('SUELTA'),
            { nombre: 'FACT', filas: 1, columnas: [columna('PAIS_ID', { referencia: 'DIM_PAIS.ID' }), columna('PADRE_ID', { referencia: 'FACT.PAIS_ID' })] },
            { nombre: 'PLANES', filas: 1, columnas: [columna('PAIS', { referencia: 'DIM_PAIS.NOMBRE' }), columna('ANO')] },
        ] });
        render(<MerPage />);

        const diagrama = within(await screen.findByTestId('mer-diagrama'));
        expect(diagrama.getAllByTestId(/^mer-relacion-/).map((r) => r.querySelector('title')?.textContent)).toEqual([
            'FACT.PAIS_ID → DIM_PAIS.ID', 'FACT.PADRE_ID → FACT.PAIS_ID', 'PLANES.PAIS → DIM_PAIS.NOMBRE',
        ]);
        expect(diagrama.getByRole('img').innerHTML).not.toContain('NaN');
        expect(diagrama.queryByText('ANO')).not.toBeInTheDocument();
        expect(diagrama.getByTestId('mer-sin-relaciones')).toHaveTextContent('Sin relaciones: SUELTA.');
    });

    it('RN-163 sin llaves foráneas no dibuja el diagrama', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockResolvedValue({ tablas: [{ nombre: 'SUELTA', filas: 0, columnas: [columna('ID')] }] });
        render(<MerPage />);

        expect(await screen.findByTestId('mer-sin-relaciones')).toHaveTextContent('SUELTA');
        expect(screen.queryByRole('img', { name: /Diagrama/ })).not.toBeInTheDocument();
    });

    it('CA-13-02 sin SQL Server lo avisa', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockResolvedValue({ tablas: null });
        render(<MerPage />);

        expect(await screen.findByTestId('mer-sin-sql')).toBeInTheDocument();
    });

    it('tras un error, Recargar vuelve a consultar', async () => {
        vi.spyOn(merService, 'obtenerEsquema').mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValue(ESQUEMA);
        render(<MerPage />);

        expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión');
        await userEvent.click(screen.getByTestId('mer-recargar'));

        expect(await screen.findByTestId('mer-tabla-DETALLE')).toBeInTheDocument();
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
});
