import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test.describe('Inicio', () => {
    test('el Planner entra a SOMóvil desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-somovil').click();

        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Planeación > SOMóvil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    });

    test('el Planner entra a la Gráfica desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-grafica').click();

        await expect(page).toHaveURL(/\/grafica$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Planeación > Gráfica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');
    });

    test('el Planner entra a la Tabla desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-tabla').click();

        await expect(page).toHaveURL(/\/planeacion$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Planeación > Tabla');
        await expect(page.getByTestId('planeacion-contexto')).toHaveAttribute('data-estado', 'listo');
    });

    test('se entra a un informe desde su tarjeta', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-informe-graficas-4-en-1').click();

        await expect(page).toHaveURL(/\/informes\/graficas-4-en-1$/);
        await expect(page.getByTestId('layout-header-title')).toHaveText('Informes > Gráficas 4 en 1');
        await expect(page.getByTestId('proximamente-pagina')).toContainText('Próximamente');
    });

    test('cada informe y el patrón de diapositivas abren «Próximamente» desde el menú', async ({ page }) => {
        await page.goto('/');

        for (const [titulo, id, ruta = `informes/${id}`, grupo = 'Informes'] of [
            ['Análisis Corto Plazo', 'analisis-corto-plazo'],
            ['Análisis Largo Plazo', 'analisis-largo-plazo'],
            ['Gráficas 4 en 1', 'graficas-4-en-1'],
            ['Gráficas 4 en 1 Rx', 'graficas-4-en-1-rx'],
            ['Visuales Presidencia', 'visuales-presidencia'],
            ['Patrón de Diapositivas', 'patron-de-diapositivas', 'patron-diapositivas', 'Configuración'],
        ]) {
            await abrirMenu(page);
            await page.getByTestId(`layout-sidebar-nav-child-${id}`).click();
            await expect(page).toHaveURL(new RegExp(`/${ruta}$`));
            await expect(page.getByTestId('layout-header-title')).toHaveText(`${grupo} > ${titulo}`);
            await expect(page.getByTestId('proximamente-pagina')).toContainText('Próximamente');
        }
    });
});
