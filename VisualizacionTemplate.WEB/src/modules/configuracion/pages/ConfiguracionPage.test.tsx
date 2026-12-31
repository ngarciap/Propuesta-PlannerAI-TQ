import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configuracionService } from '../services/configuracionService';
import type { Corte } from '../types/configuracion.types';
import ConfiguracionPage from './ConfiguracionPage';

const CORTE: Corte = {
    periodo: null, vigente: '2026-10', ultimo_real: '2026-10', disponibles: ['2026-08', '2026-09', '2026-10'],
    version: 0, actualizado_por: null, actualizado_en: null,
};

const abrir = async (corte: Partial<Corte> = {}) => {
    vi.spyOn(configuracionService, 'obtenerCorte').mockResolvedValue({ ...CORTE, ...corte });
    render(<ConfiguracionPage />);
    return screen.findByTestId('configuracion-corte-periodo');
};

describe('ConfiguracionPage', () => {
    beforeEach(() => { vi.restoreAllMocks(); });

    it('CA-07-01 abre en automático y muestra qué meses son real, estimado y planeación', async () => {
        expect(await abrir()).toHaveValue('');

        expect(screen.getByTestId('configuracion-corte-real')).toHaveTextContent('enero a octubre de 2026');
        expect(screen.getByTestId('configuracion-corte-estimado')).toHaveTextContent('noviembre a diciembre de 2026');
        expect(screen.getByTestId('configuracion-corte-planeacion')).toHaveTextContent('enero a diciembre de 2027');
        expect(screen.getByTestId('configuracion-corte-guardar')).toBeDisabled();
    });

    it('CA-07-02 al elegir un mes anterior muestra el efecto antes de guardar y lo guarda con su versión', async () => {
        const guardar = vi.spyOn(configuracionService, 'guardarCorte').mockResolvedValue({ ...CORTE, periodo: '2026-08', vigente: '2026-08', version: 1 });
        await userEvent.selectOptions(await abrir(), '2026-08');

        expect(screen.getByTestId('configuracion-corte-estimado')).toHaveTextContent('septiembre a diciembre de 2026');
        expect(screen.getByTestId('configuracion-corte-aviso')).toHaveTextContent('Ya hay reales hasta octubre de 2026');
        expect(guardar).not.toHaveBeenCalled();
        await userEvent.click(screen.getByTestId('configuracion-corte-guardar'));

        expect(guardar).toHaveBeenCalledWith('2026-08', 0);
        expect(await screen.findByTestId('configuracion-corte-guardado')).toBeInTheDocument();
        expect(screen.getByTestId('configuracion-corte-guardar')).toBeDisabled();
    });

    it('CA-07-04 si el servidor rechaza el corte muestra el motivo y conserva la selección', async () => {
        vi.spyOn(configuracionService, 'guardarCorte').mockRejectedValue(new Error('No se cambió el corte porque estos planes…'));
        const lista = await abrir({ periodo: '2026-08', vigente: '2026-08', version: 1 });
        await userEvent.selectOptions(lista, '');
        await userEvent.click(screen.getByTestId('configuracion-corte-guardar'));

        expect(await screen.findByTestId('configuracion-error')).toHaveTextContent('No se cambió el corte');
        expect(lista).toHaveValue('');
        expect(screen.queryByTestId('configuracion-corte-guardado')).not.toBeInTheDocument();
    });

    it('con real hasta diciembre no quedan estimados', async () => {
        await abrir({ vigente: '2026-12', ultimo_real: '2026-12' });

        expect(screen.getByTestId('configuracion-corte-estimado')).toHaveTextContent('Ninguno');
    });

    it('sin base de datos o sin datos cargados muestra el motivo y no deja guardar', async () => {
        vi.spyOn(configuracionService, 'obtenerCorte').mockRejectedValue(new Error('No hay datos de mercados cargados en este ambiente.'));
        render(<ConfiguracionPage />);

        expect(await screen.findByRole('alert')).toHaveTextContent('No hay datos de mercados cargados');
        expect(screen.queryByTestId('configuracion-corte-guardar')).not.toBeInTheDocument();
    });
});
