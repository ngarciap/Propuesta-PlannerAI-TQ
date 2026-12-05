import { expect, test, type Page } from '@playwright/test';

// Como texto: tests/ compila sin los tipos del DOM.
const corriendo = (page: Page) =>
    page.evaluate<number>("document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().fill === 'both').length");

test.describe('Inicio', () => {
    test('el muñeco de Informes se anima al pasar el cursor y vuelve al reposo al salir', async ({ page }) => {
        await page.goto('/');
        await expect(page.getByTestId('inicio-informes')).toBeVisible();
        expect(await corriendo(page)).toBe(0);

        await page.getByTestId('inicio-informes').hover();
        await expect.poll(() => corriendo(page)).toBeGreaterThan(0);

        await page.mouse.move(0, 0);
        await expect.poll(() => corriendo(page), { timeout: 5000 }).toBe(0);
    });

    test('el Planner entra a planear desde el botón Planear del inicio', async ({ page }) => {
        await page.goto('/');

        await page.getByTestId('inicio-planear').click();

        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    });
});
