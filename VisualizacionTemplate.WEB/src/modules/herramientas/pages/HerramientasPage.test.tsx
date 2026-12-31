import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { herramientasService } from '../services/herramientasService';
import type { Catalogo } from '../types/herramientas.types';
import { DETALLES } from './detalles';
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

        await userEvent.click(screen.getByTestId('herramientas-tab-Consulta'));
        expect(screen.getByTestId('herramienta-consultar_mercado')).toHaveAttribute('data-estado', 'planeada');
    });

    it('RN-153 cada grupo es una pestaña que muestra solo sus herramientas y se recorre con las flechas', async () => {
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockResolvedValue(CATALOGO);
        render(<HerramientasPage />);

        const propuesta = await screen.findByRole('tab', { name: 'Propuesta (1)' });
        const consulta = screen.getByRole('tab', { name: 'Consulta (1)' });
        expect(propuesta).toHaveAttribute('aria-selected', 'true');
        expect(screen.queryByTestId('herramienta-consultar_mercado')).not.toBeInTheDocument();

        await userEvent.click(consulta);
        expect(consulta).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tabpanel', { name: 'Consulta (1)' })).toContainElement(screen.getByTestId('herramienta-consultar_mercado'));
        expect(screen.queryByTestId('herramienta-fijar_celdas')).not.toBeInTheDocument();

        await userEvent.keyboard('{ArrowRight}');
        expect(propuesta).toHaveFocus();
        expect(propuesta).toHaveAttribute('aria-selected', 'true');

        await userEvent.keyboard('{ArrowLeft}');
        expect(consulta).toHaveFocus();
        expect(consulta).toHaveAttribute('aria-selected', 'true');
    });

    it('RN-152 solo la herramienta con detalle trae animación y explicación, y se alcanza con el teclado', async () => {
        const navegar = { nombre: 'navegar', familia: 'Navegación', descripcion: 'Abre una pantalla.', estado: 'disponible' as const };
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockResolvedValue({ ...CATALOGO, herramientas: [navegar, ...CATALOGO.herramientas] });
        render(<HerramientasPage />);

        expect(await screen.findByTestId('herramienta-detalle-navegar')).toHaveTextContent('no cambia cifras del plan');
        expect(screen.getByTestId('animacion-navegar')).toBeInTheDocument();
        expect(screen.getByTestId('herramienta-navegar')).toHaveAttribute('tabindex', '0');

        await userEvent.click(screen.getByTestId('herramientas-tab-Consulta'));
        expect(screen.queryByTestId('herramienta-detalle-consultar_mercado')).not.toBeInTheDocument();
        expect(screen.getByTestId('herramienta-consultar_mercado')).not.toHaveAttribute('tabindex');
    });

    it('RN-152 las disponibles de Análisis y Propuesta tienen su propia animación y explicación', async () => {
        const nombres = [
            'analizar_competidores', 'calcular_cobertura_historica', 'evaluar_viabilidad',
            'fijar_celdas', 'fijar_restriccion', 'redistribuir_marcas', 'distribuir_total', 'ajustar_gradual', 'cambiar_modo_calculo', 'registrar_evento',
        ];
        const herramientas = nombres.map((nombre) => ({ nombre, familia: 'Propuesta', descripcion: 'Breve.', estado: 'disponible' as const }));
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockResolvedValue({ ...CATALOGO, herramientas });
        render(<HerramientasPage />);

        for (const nombre of nombres) {
            const detalle = await screen.findByTestId(`herramienta-detalle-${nombre}`);
            expect(detalle).toContainElement(screen.getByTestId(`animacion-${nombre}`));
            expect(detalle).toHaveTextContent(DETALLES[nombre].explicacion);
        }
    });

    it('muestra el error si el catálogo no carga', async () => {
        vi.spyOn(herramientasService, 'obtenerCatalogo').mockRejectedValue(new Error('Sin permiso'));
        render(<HerramientasPage />);

        expect(await screen.findByTestId('herramientas-error')).toHaveTextContent('Sin permiso');
    });
});
