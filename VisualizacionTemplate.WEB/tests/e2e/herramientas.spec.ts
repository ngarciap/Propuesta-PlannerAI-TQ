import { expect, test } from '@playwright/test';

test.describe('Herramientas del asistente', () => {
    test('el Planner ve cuántas herramientas hay y la descripción de cada una', async ({ page }) => {
        await page.goto('/herramientas');

        await expect(page.getByTestId('herramientas-resumen')).toContainText('27 herramientas: 13 disponibles y 14 planeadas');
        await page.getByTestId('herramientas-tab-Propuesta').click();
        await expect(page.getByTestId('herramienta-fijar_celdas')).toContainText('Fija valores mensuales');
    });

    test('CA-10-03 cada pestaña muestra solo las herramientas de su grupo', async ({ page }) => {
        await page.goto('/herramientas');
        await expect(page.getByRole('tab')).toHaveText([
            'Navegación (1)', 'Consulta (6)', 'Análisis (6)', 'Explicabilidad del forecast (3)', 'Visualización (2)', 'Propuesta (9)',
        ]);
        await expect(page.getByTestId(/^herramienta-[a-z_]+$/)).toHaveCount(1);

        await page.getByRole('tab', { name: 'Análisis' }).click();
        await expect(page.getByTestId(/^herramienta-[a-z_]+$/)).toHaveCount(6);
        await expect(page.getByTestId('herramienta-navegar')).toBeHidden();

        await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('tab', { name: 'Explicabilidad' })).toBeFocused();
        await expect(page.getByTestId('herramienta-explicar_forecast')).toBeVisible();
    });

    test('en un celular angosto las tarjetas caben en la pantalla', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 720 });
        await page.goto('/herramientas');
        for (const grupo of ['Análisis', 'Explicabilidad del forecast']) {
            await page.getByTestId(`herramientas-tab-${grupo}`).click();
            const panel = page.getByTestId(`herramientas-familia-${grupo}`);
            await expect(panel).toBeVisible();
            expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
        }
    });

    for (const [grupo, nombre, explicacion] of [
        ['Navegación', 'navegar', 'Lleva al Planner a otra pantalla'],
        ['Análisis', 'analizar_competidores', 'Compara la participación de cada competidor'],
        ['Análisis', 'calcular_cobertura_historica', 'Calcula la cobertura de una marca'],
        ['Análisis', 'evaluar_viabilidad', 'Dice si el plan del año siguiente es viable'],
        ['Propuesta', 'fijar_celdas', 'Pone en el plan las cifras que usted pida'],
        ['Propuesta', 'fijar_restriccion', 'Fija una meta para el año'],
        ['Propuesta', 'redistribuir_marcas', 'Usted fija la evacuación de las marcas foco'],
        ['Propuesta', 'distribuir_total', 'Cambia el mercado total de la línea'],
        ['Propuesta', 'ajustar_gradual', 'Usted dice con qué cifra cierra diciembre'],
        ['Propuesta', 'cambiar_modo_calculo', 'Evacuación es mercado por participación'],
        ['Propuesta', 'registrar_evento', 'Registra un llenado de piscina'],
    ]) {
        test(`CA-10-02 al señalar o enfocar «${nombre}» se ven su animación y su explicación`, async ({ page }) => {
            await page.goto('/herramientas');
            await page.getByTestId(`herramientas-tab-${grupo}`).click();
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
