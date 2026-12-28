import { expect, test } from '@playwright/test';

test.describe('Gráfica', () => {
    test('CA-11-05 CA-11-08 CA-11-10 el Planner planea sobre la gráfica, guarda y SO Móvil muestra lo mismo', async ({ page }) => {
        await page.goto('/');
        await page.getByTestId('layout-sidebar-nav-link-grafica').click();
        const informe = page.getByTestId('planeacion-grafica-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('grafica-mercado')).toHaveValue('Antigripales');
        await expect(page.getByTestId('grafica-marca')).toHaveValue('Marca C');

        await page.getByTestId('grafica-linea').selectOption('Cuidado personal');
        await page.getByTestId('grafica-mercado').selectOption('Protección solar');
        await page.getByTestId('grafica-marca').selectOption('Marca F');
        await expect(page.getByTestId('grafica-estado-edicion')).toContainText('en Marca F');

        const digitar = async (celda: string, texto: string) => {
            await page.getByTestId(celda).click();
            await page.getByTestId(`${celda}-input`).fill(texto);
            await page.getByTestId(`${celda}-input`).press('Enter');
            await expect(page.getByTestId(celda)).toHaveText(texto);
            await expect(page.getByTestId(celda)).toHaveClass(/bg-pending-soft/);
        };
        await digitar('grafica-escenario-2027-12', '88,0');
        await digitar('grafica-obj_escenario-2027-12', '25,0');
        await expect(page.getByTestId('grafica-tabla')).not.toContainText(/evac/i);

        await page.getByTestId('grafica-guardar').click();
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar$/);

        await page.getByTestId('layout-sidebar-nav-link-planeacion-somovil').click();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-linea').selectOption('Cuidado personal');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');
        await page.getByTestId('somovil-marca').selectOption('Marca F');
        await expect(page.getByTestId('somovil-nueva_1-m12')).toHaveText('88.000');
        await expect(page.getByTestId('somovil-evacuacion-nueva_1-m12')).toHaveText('22.000');
    });

    test('CA-11-09 la Gráfica y SO Móvil comparten el escenario y abren en PPTO', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('somovil-escenario')).toHaveValue('PPTO');
        await page.getByTestId('somovil-escenario').selectOption('2DA. REV.');

        await page.getByTestId('layout-sidebar-nav-link-grafica').click();
        await expect(page.getByTestId('grafica-escenario')).toHaveValue('2DA. REV.');
        await expect(page.getByTestId('planeacion-grafica-informe')).toContainText('Mcdo II Rev');
        await page.getByTestId('grafica-escenario').selectOption('4TA. REV.');

        await page.getByTestId('layout-sidebar-nav-link-planeacion-somovil').click();
        await expect(page.getByTestId('somovil-escenario')).toHaveValue('4TA. REV.');

        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-escenario')).toHaveValue('PPTO');
    });

    test('CA-11-11 las filas que se planean llevan el fondo de su variable y lo digitado sigue en amarillo', async ({ page }) => {
        await page.goto('/grafica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');

        for (const [fila, fondo] of [
            ['escenario', 'rgb(218, 238, 243)'], ['obj_escenario', 'rgb(242, 220, 219)'], ['real', 'rgb(255, 255, 255)'],
        ]) {
            await expect(page.getByTestId(`grafica-fila-${fila}`)).toHaveCSS('background-color', fondo);
            await expect(page.getByTestId(`grafica-fila-${fila}`).getByRole('rowheader')).toHaveCSS('background-color', fondo);
        }

        const enero = page.getByTestId('grafica-escenario-2027-01');
        await enero.click();
        await page.getByTestId('grafica-escenario-2027-01-input').fill('70,0');
        await page.getByTestId('grafica-escenario-2027-01-input').press('Enter');
        await expect(enero).toHaveCSS('background-color', 'rgb(255, 246, 199)');
    });

    test('CA-11-13 la gráfica crece hasta llenar el alto de la pantalla sin obligar a desplazarse', async ({ page }) => {
        const alto = async () => (await page.getByTestId('grafica-chart').boundingBox())!.height;
        await page.setViewportSize({ width: 1920, height: 1000 });
        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');
        const antes = await alto();
        expect(antes).toBeGreaterThan(250);

        await page.setViewportSize({ width: 1920, height: 1100 });

        await expect.poll(alto).toBeGreaterThan(antes + 50);
        await expect.poll(async () => await alto() - (await page.getByTestId('grafica-chart').locator('svg').boundingBox())!.height).toBeLessThan(1);
        await expect(page.getByText('Cierre Mercados')).toBeInViewport({ ratio: 1 });
        const pagina = (await page.locator('html').boundingBox())!;
        expect(pagina.height).toBeLessThanOrEqual(1100);
    });

    test('CA-11-01 cada columna de la tabla queda debajo de su mes en la gráfica', async ({ page }) => {
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-menu-button').click();
        const chart = page.getByTestId('grafica-chart');
        const marco = async () => (await chart.boundingBox())!.width - (await chart.locator('svg').boundingBox())!.width;
        await expect.poll(async () => (await chart.boundingBox())!.width).toBeGreaterThan(1700);
        await expect.poll(marco).toBeLessThan(1);
        const caja = (await chart.boundingBox())!;
        const primera = (await page.getByTestId('grafica-real-2021').boundingBox())!;
        const ultima = (await page.getByTestId('grafica-real-2027-12').boundingBox())!;

        expect(Math.abs(primera.x - (caja.x + caja.width * 0.095))).toBeLessThan(2);
        expect(Math.abs(ultima.x + ultima.width - (caja.x + caja.width * (1 - 0.0386)))).toBeLessThan(2);
    });
});
