import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test.describe('HealthCheck', { tag: '@smoke' }, () => {
    test('llega al diagnóstico desde el menú', async ({ page }) => {
        await page.goto('/');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-healthcheck').click();

        await expect(page).toHaveURL(/\/healthcheck$/);
        await expect(page.getByTestId('healthcheck-title')).toBeVisible();
    });

    test('el diagnóstico completo responde contra el backend', async ({ page }) => {
        await page.goto('/healthcheck');

        await page.getByTestId('healthcheck-run-all-button').click();

        await expect(page.getByTestId('healthcheck-status-public-success')).toBeVisible();
        await expect(page.getByTestId('healthcheck-status-auth-success')).toBeVisible();
        await expect(page.getByTestId('healthcheck-auth-details')).toContainText('BACK_MOCK');
        await expect(page.getByTestId('healthcheck-public-details')).not.toContainText('BACK_MOCK');
    });
});
