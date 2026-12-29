import { expect, test, type Page } from '@playwright/test';
import { abrirMenu } from './menu';

const guardado = (page: Page) => page.waitForResponse((r) => r.url().includes('/Asistente/conversaciones/') && r.request().method() === 'PUT'
    && r.request().postDataJSON().mensajes.at(-1).autor === 'asistente' && r.ok());

test('CA-02-22 CA-02-23 CA-02-24 seis chats dejan cinco, se reabren al recargar y se eliminan', async ({ page }) => {
    await page.goto('/so-movil');
    await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    await page.getByTestId('layout-header-asistente-button').hover();
    await page.getByTestId('layout-header-asistente-escribir').click();

    for (let i = 1; i <= 6; i++) {
        await page.getByTestId('asistente-nuevo-chat').click();
        await expect(page.getByTestId('asistente-mensaje-0')).toBeHidden();
        const listo = guardado(page);
        await page.getByTestId('asistente-entrada').fill(`¿Cómo está el mercado? ${i}`);
        await page.getByTestId('asistente-enviar').click();
        await listo;
    }
    const titulos = page.getByTestId(/^chats-abrir-/);
    const cinco = [6, 5, 4, 3, 2].map((i) => `¿Cómo está el mercado? ${i}`);
    await expect(titulos).toHaveText(cinco);

    await page.reload();
    await expect(titulos).toHaveText(cinco);
    await expect(page.getByTestId('asistente-mensaje-0')).toContainText('¿Cómo está el mercado? 6');
    await abrirMenu(page);
    await page.getByTestId('chats-abrir-4').click();
    await expect(page.getByTestId('asistente-mensaje-0')).toContainText('¿Cómo está el mercado? 2');
    await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Analista → Consultar mercado');
    await expect(page).toHaveURL(/\/so-movil$/);

    await page.getByTestId('chats-opciones-4').click();
    await page.getByTestId('chats-eliminar-4').click();
    const borrado = page.waitForResponse((r) => r.request().method() === 'DELETE' && r.ok());
    await page.getByTestId('chats-dialogo-confirm-button').click();
    await borrado;
    await page.reload();
    await expect(titulos).toHaveText(cinco.slice(0, 4));
});
