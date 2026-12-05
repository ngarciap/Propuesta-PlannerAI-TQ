import { expect, test } from '@playwright/test';

test.describe('Centro de Ayuda', { tag: '@smoke' }, () => {
    test('el ? abre el manual en otra pestaña, en la sección del primer rol del usuario', async ({ page, context }) => {
        await page.goto('/');
        const ayuda = page.getByTestId('layout-header-help-button');

        const [manual] = await Promise.all([context.waitForEvent('page'), ayuda.click()]);
        await manual.waitForLoadState();

        expect(new URL(manual.url()).pathname).toBe('/Centro-Ayuda.html');
        expect(new URL(manual.url()).hash).toBe('#rol-administrador');
        await expect(manual.getByRole('heading', { name: 'Centro de Ayuda', level: 1 })).toBeVisible();
        await expect(manual.locator('img').first()).toHaveAttribute('src', /^data:image\//);
    });
});
