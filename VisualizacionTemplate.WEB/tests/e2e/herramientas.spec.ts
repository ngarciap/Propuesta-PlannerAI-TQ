import { expect, test } from '@playwright/test';

test.describe('Herramientas del asistente', () => {
    test('el Planner ve cuántas herramientas hay y la descripción de cada una', async ({ page }) => {
        await page.goto('/herramientas');

        await expect(page.getByTestId('herramientas-resumen')).toContainText('24 herramientas: 5 disponibles y 19 planeadas');
        await expect(page.getByTestId('herramienta-fijar_celdas')).toContainText('Fija valores mensuales');
    });
});
