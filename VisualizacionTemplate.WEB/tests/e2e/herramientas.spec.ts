import { expect, test } from '@playwright/test';

test.describe('Herramientas del asistente', () => {
    test('el Planner ve cuántas herramientas hay y la descripción de cada una', async ({ page }) => {
        await page.goto('/herramientas');

        await expect(page.getByTestId('herramientas-resumen')).toContainText('25 herramientas: 11 disponibles y 14 planeadas');
        await expect(page.getByTestId('herramienta-fijar_celdas')).toContainText('Fija valores mensuales');
    });

    for (const [nombre, explicacion] of [
        ['navegar', 'Lleva al Planner a otra pantalla'],
        ['analizar_competidores', 'Compara la participación de cada competidor'],
        ['calcular_cobertura_historica', 'Calcula la cobertura de una marca'],
        ['evaluar_viabilidad', 'Dice si una participación luce alcanzable'],
        ['fijar_celdas', 'Pone en el plan las cifras que usted pida'],
        ['fijar_restriccion', 'Fija una meta para el año'],
        ['redistribuir_marcas', 'Usted fija la evacuación de las marcas foco'],
        ['cambiar_modo_calculo', 'Evacuación es mercado por participación'],
        ['registrar_evento', 'Registra un llenado de piscina'],
    ]) {
        test(`CA-10-02 al señalar o enfocar «${nombre}» se ven su animación y su explicación`, async ({ page }) => {
            await page.goto('/herramientas');
            const tarjeta = page.getByTestId(`herramienta-${nombre}`);
            const detalle = page.getByTestId(`herramienta-detalle-${nombre}`);
            const paso = page.getByTestId(`animacion-${nombre}`).locator('.paso-2').first();
            await expect(tarjeta).toBeVisible();
            await expect(detalle).toBeHidden();

            await tarjeta.hover();
            await expect(detalle).toHaveCSS('transition-delay', '0.2s');
            await expect(detalle).toBeVisible();
            await expect(detalle).toContainText(explicacion);
            await expect(paso).toHaveCSS('animation-name', 'paso-2');

            await page.mouse.move(0, 0);
            await expect(detalle).toBeHidden();

            await tarjeta.focus();
            await expect(detalle).toBeVisible();

            await page.emulateMedia({ reducedMotion: 'reduce' });
            await expect(paso).toHaveCSS('animation-name', 'none');
            await expect(detalle).toBeVisible();
        });
    }
});
