import { expect, test, type Page } from '@playwright/test';
import { abrirMenu } from './menu';
import { dictar } from './voz-falsa';

const boton = (page: Page) => page.getByTestId('layout-header-asistente-button');

async function hablar(page: Page) {
    await boton(page).hover();
    await page.getByTestId('layout-header-asistente-hablar').click();
}

async function digitarEnero(page: Page) {
    await page.goto('/so-movil');
    await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    await page.getByTestId('somovil-nueva_1-m1').click();
    await page.getByTestId('somovil-nueva_1-m1-input').fill('44444');
    await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');
    await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
}

test.describe('Navegación por voz', () => {
    test('CA-02-14 CA-02-15 desde Inicio el Planner habla sin abrir el panel, llega a la Gráfica filtrada y la conversación sigue', async ({ page }) => {
        await dictar(page, 'Abre la gráfica de Ecuador', 'Filtra la marca F');
        await page.goto('/');
        await expect(page.getByTestId('layout-header-asistente-opciones')).toHaveAttribute('inert');
        await hablar(page);

        await expect(page).toHaveURL(/\/grafica$/);
        await expect(page.getByTestId('grafica-pais')).toHaveValue('Ecuador');
        await expect(page.getByTestId('grafica-marca')).toHaveValue('Marca F');
        await expect(page.getByTestId('grafica-linea')).toHaveValue('Cuidado personal');
        await expect(page.getByTestId('layout-asistente')).toBeHidden();
        await expect(page.getByTestId('voz-barra')).toBeHidden();

        await boton(page).hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await expect(page.getByTestId('asistente-mensaje-0')).toContainText('Abre la gráfica de Ecuador');
        await expect(page.getByTestId('asistente-mensaje-3-agente')).toHaveText('Orquestador → Navegar');
    });

    test('CA-02-16 por escrito el asistente no navega: explica que se hace con «Hablar»', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await boton(page).hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Abre la gráfica');
        await page.getByTestId('asistente-enviar').click();

        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('«Hablar»');
        await expect(page).toHaveURL(/\/so-movil$/);
    });

    test('CA-02-17 con cambios sin guardar, la voz no los descarta: el Planner decide en la pantalla', async ({ page }) => {
        await dictar(page, 'Ve a inicio');
        await digitarEnero(page);
        await hablar(page);

        await expect(page.getByTestId('sin-guardar')).toBeVisible();
        await expect.poll(() => page.evaluate(() => (globalThis as unknown as { __leido: string }).__leido)).toContain('confirme en la pantalla');
        await page.getByTestId('sin-guardar-cancel-button').click();
        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('44.444');
    });

    test('CA-01-04 CA-09-34 la Tabla abre con los filtros de SOMóvil, sin aviso y con lo digitado', async ({ page }) => {
        await digitarEnero(page);
        const mercado = await page.getByTestId('somovil-mercado').inputValue();
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();

        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('sin-guardar')).toBeHidden();
        await expect(page.getByTestId('contexto-mercado')).toHaveValue(mercado);
        await expect(page.getByTestId('planeacion-guardar')).toHaveText(/Guardar \(1\)/);

        await page.getByTestId('planeacion-deshacer').click();
        await page.getByTestId('contexto-mercado').selectOption('');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-grafica').click();
        await expect(page.getByTestId('grafica-mercado')).toHaveValue('');
    });

    test('CA-02-18 por voz el forecast de la Gráfica se muestra y se oculta con el mismo botón', async ({ page }) => {
        await dictar(page, 'Muestra el forecast');
        await page.goto('/grafica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');
        await hablar(page);

        await expect(page.getByTestId('grafica-forecast')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByTestId('grafica-fila-forecast')).toBeVisible();
        await expect(page.getByTestId('voz-barra')).toBeHidden();

        await page.evaluate(() => { (globalThis as unknown as { __dictado: string[] }).__dictado = ['Quita el forecast']; });
        await hablar(page);
        await expect(page.getByTestId('grafica-forecast')).toHaveAttribute('aria-pressed', 'false');
        await expect(page.getByTestId('grafica-fila-forecast')).toBeHidden();
    });

    test('CA-02-19 desde la Gráfica la voz abre en la Tabla el dashboard pedido y lo deja a la vista', async ({ page }) => {
        await dictar(page, 'Muestra el inventario de Marca B');
        await page.setViewportSize({ width: 1440, height: 800 });
        await page.goto('/grafica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');
        await hablar(page);

        await expect(page).toHaveURL(/\/planeacion$/);
        await expect(page.getByTestId('dashboards-vista')).toHaveValue('inventario');
        await expect(page.getByTestId('dashboards-entidad')).toHaveValue('Marca B');
        await expect(page.getByTestId('dashboards-grafico')).toBeInViewport({ ratio: 0.9 });
    });

    test('CA-02-20 una sola orden abre SO Móvil de Ecuador y pone la cifra en ese plan', async ({ page }) => {
        await dictar(page, 'Abre so móvil de Ecuador con protección solar y pon enero en 500');
        await page.goto('/');
        await hablar(page);

        await expect(page).toHaveURL(/\/so-movil$/);
        await expect(page.getByTestId('somovil-pais')).toHaveValue('Ecuador');
        await expect(page.getByTestId('somovil-mercado')).toHaveValue('Protección solar');
        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('500');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
    });

    test('CA-02-21 si cancela el cambio de filtro, la cifra de la misma orden no se aplica', async ({ page }) => {
        await dictar(page, 'Filtra ecuador con protección solar y pon marzo en 500');
        await digitarEnero(page);
        const marzo = await page.getByTestId('somovil-nueva_1-m3').innerText();
        await hablar(page);
        await page.getByTestId('sin-guardar-cancel-button').click();

        await expect(page.getByTestId('voz-barra')).toBeHidden();
        await expect(page.getByTestId('somovil-pais')).toHaveValue('Colombia');
        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('44.444');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveText(marzo);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
    });
});
