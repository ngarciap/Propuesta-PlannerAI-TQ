import { expect, test } from '@playwright/test';

test.describe('SO Móvil', () => {
    test('CA-09-03 el Planner digita la Nueva Proyección de un mercado y la cuadrícula la muestra', async ({ page }) => {
        await page.goto('/');
        await page.getByTestId('layout-sidebar-nav-link-so-movil').click();

        const informe = page.getByTestId('planeacion-somovil-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('somovil-estado-edicion')).toHaveText('Filtre un mercado para planear.');
        await expect(page.getByTestId('somovil-ritmo-t2-prom')).not.toHaveText('—');

        await page.getByTestId('somovil-mercado').selectOption('Dolor y fiebre');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        const totalAntes = await page.getByTestId('somovil-nueva_1-ano').textContent();

        await page.getByTestId('somovil-nueva_1-m1').click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('99999');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');

        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('99.999');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('1 mes(es) fijado(s)');
        await expect(page.getByTestId('somovil-nueva_1-ano')).not.toHaveText(totalAntes ?? '');

        await page.getByTestId('layout-sidebar-nav-link-planeacion').click();
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('celda-mercado-dolor-y-fiebre-1')).toHaveText('99.999');
    });
});
