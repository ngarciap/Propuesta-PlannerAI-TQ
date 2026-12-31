import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test('CA-13-01 CA-13-04 el Administrador ve las tablas de SQL Server y sus relaciones', async ({ page }) => {
    await page.goto('/');
    await abrirMenu(page);
    await page.getByTestId('layout-sidebar-nav-child-mer').click();
    await expect(page).toHaveURL(/\/mer$/);

    const planes = page.getByTestId('mer-tabla-PLANES');
    await expect(planes.getByTestId('mer-columna-ID').getByLabel('Llave primaria')).toBeVisible();
    await expect(planes.getByTestId('mer-columna-PAIS')).toContainText('nvarchar(80)');

    await expect(page.getByTestId('mer-tabla-FACT_MARCA').getByTestId('mer-columna-MERCADO_ID')).toContainText('→ DIM_MERCADO.ID');

    const diagrama = page.getByTestId('mer-diagrama');
    await expect(diagrama.getByTestId(/^mer-relacion-FACT_MARCA\./)).toHaveCount(6);
    await expect(diagrama.getByTestId(/^mer-relacion-FACT_MERCADO\./)).toHaveCount(5);
    await expect(diagrama.getByTestId('mer-relacion-PLANES.PAIS').locator('title')).toHaveText('PLANES.PAIS → DIM_PAIS.NOMBRE');
    await expect(diagrama.getByTestId(/^mer-relacion-PLANES\./)).toHaveCount(3);
    await expect(diagrama.getByTestId('mer-sin-relaciones')).toContainText('CONVERSACIONES');

    await page.getByTestId('mer-recargar').click();
    await expect(page.getByTestId('mer-recargar')).toHaveText(/Recargar/);
    await expect(planes).toBeVisible();
});
