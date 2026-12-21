import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { herramientasService } from '../services/herramientasService';
import type { Catalogo } from '../types/herramientas.types';
import HerramientasPage from './HerramientasPage';

const CATALOGO: Catalogo = {
    total: 2, disponibles: 1, planeadas: 1,
    herramientas: [
        { nombre: 'fijar_celdas', familia: 'Propuesta', descripcion: 'Fija valores mensuales.', estado: 'disponible' },
        { nombre: 'consultar_mercado', familia: 'Consulta', descripcion: 'Serie de mercado.', estado: 'planeada' },
    ],
};

describe('HerramientasPage', () => {
    beforeEach(() => vi.restoreAllMocks());

    it('muestra cuántas herramientas hay y la descripción y estado de cada una', async () => {
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockResolvedValue(CATALOGO);
        render(<HerramientasPage />);

        expect(await screen.findByTestId('herramientas-resumen')).toHaveTextContent('2 herramientas: 1 disponibles y 1 planeadas');
        expect(screen.getByTestId('herramienta-fijar_celdas')).toHaveTextContent('Fija valores mensuales.');
        expect(screen.getByTestId('herramienta-fijar_celdas')).toHaveAttribute('data-estado', 'disponible');
        expect(screen.getByTestId('herramienta-consultar_mercado')).toHaveAttribute('data-estado', 'planeada');
    });

    it('muestra el error si el catálogo no carga', async () => {
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockRejectedValue(new Error('Sin permiso'));
        render(<HerramientasPage />);

        expect(await screen.findByTestId('herramientas-error')).toHaveTextContent('Sin permiso');
    });
});
