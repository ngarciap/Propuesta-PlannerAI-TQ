import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test('CA-13-01 el Administrador ve las tablas de SQL Server y la base plana', async ({ page }) => {
    await page.goto('/');
    await abrirMenu(page);
    await page.getByTestId('layout-sidebar-nav-child-mer-de-la-app').click();
    await expect(page).toHaveURL(/\/mer$/);

    const planes = page.getByTestId('mer-tabla-PLANES');
    await expect(planes.getByTestId('mer-columna-ID').getByLabel('Llave primaria')).toBeVisible();
    await expect(planes.getByTestId('mer-columna-PAIS')).toContainText('nvarchar(80)');
    await expect(page.getByTestId('mer-tabla-base_plana.parquet').getByTestId('mer-columna-mercado_real')).toContainText('double');

    await expect(page.getByTestId('mer-tabla-FACT_MARCA').getByTestId('mer-columna-MERCADO_ID')).toContainText('→ DIM_MERCADO.ID');

    await page.getByTestId('mer-recargar').click();
    await expect(page.getByTestId('mer-recargar')).toHaveText(/Recargar/);
    await expect(planes).toBeVisible();
});
