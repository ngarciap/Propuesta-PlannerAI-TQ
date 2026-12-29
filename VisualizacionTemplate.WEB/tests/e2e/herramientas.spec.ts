import { expect, test } from '@playwright/test';

test.describe('Herramientas del asistente', () => {
    test('el Planner ve cuántas herramientas hay y la descripción de cada una', async ({ page }) => {
        await page.goto('/herramientas');

        await expect(page.getByTestId('herramientas-resumen')).toContainText('25 herramientas: 11 disponibles y 14 planeadas');
        await expect(page.getByTestId('herramienta-fijar_celdas')).toContainText('Fija valores mensuales');
    });

    test('CA-10-02 al señalar o enfocar «navegar» se ven su animación y su explicación', async ({ page }) => {
        await page.goto('/herramientas');
        const tarjeta = page.getByTestId('herramienta-navegar');
        const detalle = page.getByTestId('herramienta-detalle-navegar');
        const barra = page.locator('.navegar-barra').first();
        await expect(tarjeta).toBeVisible();
        await expect(detalle).toBeHidden();

        await tarjeta.hover();
        await expect(detalle).toBeVisible();
        await expect(detalle).toContainText('Lleva al Planner a otra pantalla');
        await expect(barra).toHaveCSS('animation-name', 'navegarBarra');

        await page.mouse.move(0, 0);
        await expect(detalle).toBeHidden();

        await tarjeta.focus();
        await expect(detalle).toBeVisible();

        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(barra).toHaveCSS('animation-name', 'none');
        await expect(detalle).toBeVisible();
    });
});
