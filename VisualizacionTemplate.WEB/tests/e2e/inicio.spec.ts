import { expect, test } from '@playwright/test';

test.describe('Inicio', () => {
    test('el Planner entra a SOMóvil desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-somovil').click();

        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Planeación SOMóvil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    });

    test('el Planner entra a la Gráfica desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-grafica').click();

        await expect(page).toHaveURL(/\/grafica$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Gráfica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');
    });

    test('el Planner entra a la Tabla desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-tabla').click();

        await expect(page).toHaveURL(/\/planeacion$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Planeación Tabla');
        await expect(page.getByTestId('planeacion-contexto')).toHaveAttribute('data-estado', 'listo');
    });
});
