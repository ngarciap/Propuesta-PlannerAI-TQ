import type { Page } from '@playwright/test';

export async function abrirMenu(page: Page) {
    const colapsado = await page.getByTestId('layout-sidebar-container').evaluate((menu) => menu.classList.contains('w-20'));
    if (colapsado) await page.getByTestId('layout-header-menu-button').click();
}
