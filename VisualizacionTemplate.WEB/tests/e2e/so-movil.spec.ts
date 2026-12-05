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

    test('CA-09-11 CA-09-12 CA-09-13 lo digitado queda en amarillo, se guarda en la base y deshacer no pasa de lo guardado', async ({ page }) => {
        await page.goto('/');
        await page.getByTestId('layout-sidebar-nav-link-so-movil').click();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-linea').selectOption('Vitaminas');
        await page.getByTestId('somovil-mercado').selectOption('Multivitamínicos');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        const enero = page.getByTestId('somovil-nueva_1-m1');
        const febrero = page.getByTestId('somovil-nueva_1-m2');
        const febreroForecast = await febrero.textContent();

        await enero.click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('77777');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');

        await expect(enero).toHaveText('77.777');
        await expect(enero).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);

        await page.getByTestId('somovil-guardar').click();
        await expect(enero).not.toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-deshacer')).toBeDisabled();

        await febrero.click();
        await page.getByTestId('somovil-nueva_1-m2-input').fill('55555');
        await page.getByTestId('somovil-nueva_1-m2-input').press('Enter');
        await expect(febrero).toHaveClass(/bg-pending-soft/);
        await page.getByTestId('somovil-deshacer').click();
        await expect(febrero).toHaveText(febreroForecast ?? '');
        await expect(page.getByTestId('somovil-deshacer')).toBeDisabled();

        await page.reload();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-linea').selectOption('Vitaminas');
        await page.getByTestId('somovil-mercado').selectOption('Multivitamínicos');
        await expect(enero).toHaveText('77.777');
        await expect(enero).not.toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('1 mes(es) fijado(s)');
    });
});
