import { expect, test, type Page } from '@playwright/test';
import { abrirMenu } from './menu';

const BLANCO = 'rgb(255, 255, 255)';
const COLOR = 'rgb(218, 238, 243)';

async function fijarCorte(page: Page, periodo: string) {
    await abrirMenu(page);
    await page.getByTestId('layout-sidebar-nav-child-configuracion-meses').click();
    await page.getByTestId('configuracion-corte-periodo').selectOption(periodo);
    await page.getByTestId('configuracion-corte-guardar').click();
    await expect(page.getByTestId('configuracion-corte-guardado')).toBeVisible();
}

async function abrirSoMovil(page: Page) {
    await abrirMenu(page);
    await page.getByTestId('layout-sidebar-nav-child-somovil').click();
    await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
}

test('CA-07-01 CA-07-02 el Administrador mueve el corte y las pantallas de planeación lo siguen', async ({ page }) => {
    await page.goto('/');
    await abrirMenu(page);
    await page.getByTestId('layout-sidebar-nav-child-configuracion-meses').click();
    await expect(page.getByTestId('configuracion-corte-real')).toHaveText('enero a octubre de 2026');
    await expect(page.getByTestId('configuracion-corte-estimado')).toHaveText('noviembre a diciembre de 2026');
    await abrirSoMovil(page);
    const septiembre = page.getByTestId('somovil-nueva_0-m9');
    const real = (await septiembre.textContent())!;
    await expect(septiembre).toHaveCSS('background-color', BLANCO);

    try {
        await fijarCorte(page, '2026-08');

        await abrirSoMovil(page);
        await expect(page.getByText('Real hasta el mes 8 de 2026')).toBeVisible();
        await expect(page.getByTestId('somovil-nueva_0-m8')).toHaveCSS('background-color', BLANCO);
        await expect(septiembre).toHaveCSS('background-color', COLOR);
        await expect(septiembre).not.toHaveText(real);
        await expect(page.getByTestId('somovil-real-m9')).toHaveText('0');
        await expect(page.getByTestId('somovil-pron_0-m9')).not.toHaveText('0');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-grafica').click();
        await expect(page.getByText('Cierre Mercados').locator('..')).toContainText('ago-26');
    } finally {
        await fijarCorte(page, '');
    }

    await abrirSoMovil(page);
    await expect(page.getByText('Real hasta el mes 10 de 2026')).toBeVisible();
    await expect(septiembre).toHaveText(real);
});

test('CA-07-04 CA-09-27 al llegar el real de un mes con un estimado guardado, manda el real y el corte se guarda', async ({ page }) => {
    await page.goto('/');
    await abrirSoMovil(page);
    const septiembre = page.getByTestId('somovil-nueva_0-m9');
    const real = (await septiembre.textContent())!;

    try {
        await fijarCorte(page, '2026-08');
        await abrirSoMovil(page);
        await expect(septiembre).toHaveAttribute('tabindex', '0');
        await septiembre.click();
        await page.getByTestId('somovil-nueva_0-m9-input').fill('66666');
        await page.getByTestId('somovil-nueva_0-m9-input').press('Enter');
        await expect(septiembre).toHaveText('66.666');
        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);
        await expect(page.getByTestId('somovil-guardar')).toBeDisabled();
    } finally {
        await fijarCorte(page, '');
    }

    await abrirSoMovil(page);
    await expect(page.getByText('Real hasta el mes 10 de 2026')).toBeVisible();
    await expect(septiembre).toHaveText(real);
    await expect(septiembre).not.toHaveAttribute('tabindex');
});
