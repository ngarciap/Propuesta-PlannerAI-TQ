import { expect, test } from '@playwright/test';

test.describe('Espacio de planeación', () => {
    test('el Planner fija una cifra, aprueba una propuesta del asistente y la revierte', async ({ page }) => {
        await page.goto('/');
        await page.getByTestId('layout-sidebar-nav-link-planeacion-tabla').click();

        const cuadricula = page.getByTestId('planeacion-cuadricula');
        await expect(cuadricula).toHaveAttribute('data-estado', 'listo');
        const evacuacionMarzo = page.getByTestId('celda-marca-marca-a-evacuacion-3');
        const antes = await evacuacionMarzo.textContent();

        await page.getByTestId('celda-marca-marca-a-participacion-3').click();
        await page.getByTestId('celda-marca-marca-a-participacion-3-input').fill('25');
        await page.getByTestId('celda-marca-marca-a-participacion-3-input').press('Enter');

        await expect(page.getByTestId('planeacion-cambios')).toContainText('1 cambio(s)');
        await expect(page.getByTestId('celda-marca-marca-a-participacion-3')).toHaveText('25,0 %');
        await expect(evacuacionMarzo).not.toHaveText(antes ?? '');

        await page.getByTestId('layout-header-asistente-button').click();
        await page.getByTestId('asistente-entrada').fill('Fija la participación de Marca A en 15 %');
        await page.getByTestId('asistente-enviar').click();
        const propuesta = page.getByTestId('propuesta-1');
        await expect(propuesta).toHaveAttribute('data-estado-propuesta', 'pendiente');
        await expect(page.getByTestId('propuesta-1-impactos')).toBeVisible();

        await page.getByTestId('propuesta-1-aprobar').click();
        await expect(propuesta).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('total-marca-marca-a-participacion-ano')).toHaveText('15,0 %');
        await expect(page.getByTestId('planeacion-cambios')).toContainText('2 cambio(s)');

        await page.getByTestId('propuesta-1-revertir').click();
        await expect(propuesta).toHaveAttribute('data-estado-propuesta', 'revertida');
        await expect(page.getByTestId('planeacion-cambios')).toContainText('1 cambio(s)');
    });

    test('los dashboards pintan la vista elegida con datos del motor', async ({ page }) => {
        await page.goto('/planeacion');

        await page.getByTestId('dashboards-vista').selectOption('puente_colocacion');

        await expect(page.getByTestId('dashboards-grafico')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('planeacion-dashboards')).toContainText('Mercados TQ sintético');
    });

    test('marcas foco que superan el total línea se rechazan sin cambiar el plan', async ({ page }) => {
        await page.goto('/planeacion');
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('planeacion-marcas-foco').click();
        await page.getByTestId('marcas-foco-marca-a').fill('900.000');
        await page.getByTestId('marcas-foco-total').fill('100.000');
        await page.getByTestId('marcas-foco-confirm-button').click();

        await expect(page.getByTestId('planeacion-error')).toContainText('superan el total línea');
        await expect(page.getByTestId('planeacion-cambios')).toContainText('0 cambio(s)');
    });
});
