import { expect, test } from '@playwright/test';

test.describe('Inicio', () => {
    test('el Planner entra a planear desde el botón Planear del inicio', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByTestId('inicio-informes')).toBeVisible();

        await page.getByTestId('inicio-planear').click();

        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    });
});
