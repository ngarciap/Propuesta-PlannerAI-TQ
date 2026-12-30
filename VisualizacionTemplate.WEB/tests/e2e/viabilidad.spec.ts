import { expect, test, type Page } from '@playwright/test';
import { abrirMenu } from './menu';

const listo = (page: Page) => expect(page.getByTestId('viabilidad-informe')).toHaveAttribute('data-estado', 'listo');

async function pedir(page: Page, mensaje: string) {
    await page.getByTestId('asistente-entrada').fill(mensaje);
    await page.getByTestId('asistente-enviar').click();
}

async function abrirSoMovilConChat(page: Page) {
    await page.goto('/so-movil');
    await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
    await page.getByTestId('layout-header-asistente-button').hover();
    await page.getByTestId('layout-header-asistente-escribir').click();
}

test.describe('Viabilidad', () => {
    test('CA-12-01 CA-12-06 desde el menú se ven el veredicto y los componentes resumidos, con sus datos a pedido', async ({ page }) => {
        await page.goto('/');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-viabilidad').click();
        await listo(page);

        await expect(page.getByTestId('viabilidad-veredicto')).toHaveText(/Viable|Poco viable/);
        for (const c of ['ritmos', 'crecimiento', 'mensualizacion', 'escenarios', 'techo']) await expect(page.getByTestId(`viabilidad-${c}`)).toBeVisible();
        await expect(page.getByTestId('viabilidad-ritmos-resumen').locator('tbody tr')).toHaveCount(4);
        await expect(page.getByTestId('viabilidad-mensualizacion-tabla')).toBeHidden();
        await page.getByTestId('viabilidad-recorrido').waitFor({ state: 'detached' });
        await page.getByTestId('viabilidad-mensualizacion-ver-datos').click();
        await expect(page.getByTestId('viabilidad-mensualizacion-tabla').locator('tbody tr')).toHaveCount(24);
    });

    test('CA-12-07 CA-12-08 al abrir recorre SOMóvil hasta los ritmos, se puede saltar y repetir', async ({ page }) => {
        await page.goto('/viabilidad');
        const recorrido = page.getByTestId('viabilidad-recorrido');
        await expect(page.getByTestId('viabilidad-recorrido-rotulo')).toContainText('SOMóvil › Mercado › Ritmos históricos trimestrales');
        await expect(page.getByTestId('viabilidad-veredicto')).toBeVisible();
        const enSoMovil = await recorrido.locator('[data-celda="nueva_1-ritmo-t1"]').innerText();
        const promedio = await recorrido.getByTestId('somovil-ritmo-t1-prom').innerText();
        await expect(recorrido).toHaveCount(0);
        await expect(page.locator('[data-destino="mercado-Trimestre 1-valor"]')).toHaveText(enSoMovil.replace('%', ' %'));
        await expect(page.locator('[data-destino="mercado-Trimestre 1-rango"]')).toHaveText(promedio.replace('%', ' %'));

        await page.getByTestId('viabilidad-crecimiento-recorrer').click();
        await expect(page.getByTestId('viabilidad-recorrido-rotulo')).toContainText('% ∆ del total del año');
        await page.keyboard.press('Escape');
        await expect(recorrido).toHaveCount(0);
    });

    test('CA-12-11 bajar a la gráfica durante el recorrido lo termina y la gráfica se anima a la vista, cada vez que se llega', async ({ page }) => {
        await page.goto('/viabilidad');
        const etapa = page.getByTestId('viabilidad-grafica-etapa');
        await expect(page.getByTestId('viabilidad-recorrido')).toBeVisible();
        for (const vez of [1, 2]) {
            await page.mouse.move(640, 500);
            await page.mouse.wheel(0, 3000);
            await expect(page.getByTestId('viabilidad-recorrido')).toHaveCount(0, { timeout: 1000 });
            await expect(etapa, `llegada ${vez}`).toHaveAttribute('data-etapa', 'entrando', { timeout: 1500 });
            await expect(etapa).toHaveAttribute('data-etapa', 'completa');
            await page.mouse.wheel(0, -3000);
            await expect(etapa).toHaveAttribute('data-etapa', 'espera');
        }
    });

    test('CA-12-09 con el movimiento reducido, «Ver en SOMóvil» muestra las celdas centradas y espera', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto('/viabilidad');
        await page.getByTestId('viabilidad-ritmos-recorrer').click();
        const marco = (await page.getByTestId('viabilidad-recorrido').boundingBox())!;
        for (const celda of ['prom-ritmo-t1', 'nueva_1-ritmo-t4']) {
            const caja = (await page.locator(`[data-celda="${celda}"]`).boundingBox())!;
            expect(caja.x).toBeGreaterThanOrEqual(marco.x);
            expect(caja.x + caja.width).toBeLessThanOrEqual(marco.x + marco.width);
            expect(caja.y).toBeGreaterThanOrEqual(marco.y);
            expect(caja.y + caja.height).toBeLessThanOrEqual(marco.y + marco.height);
        }
        await page.getByTestId('viabilidad-recorrido-saltar').click();
        await expect(page.getByTestId('viabilidad-recorrido')).toHaveCount(0);
    });

    test('CA-12-10 CA-12-11 la gráfica aparece al llegar a ella, con la diferencia del mes digitado, y abre la Gráfica completa', async ({ page }) => {
        await page.goto('/so-movil');
        await page.getByTestId('somovil-nueva_1-m1').click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('60000');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-viabilidad').click();
        await listo(page);
        await expect(page.getByTestId('viabilidad-forecast-frase')).toContainText('por encima del forecast');
        const etapa = page.getByTestId('viabilidad-grafica-etapa');
        await expect(page.getByTestId('viabilidad-recorrido')).toHaveCount(0);
        await expect(etapa).toHaveAttribute('data-etapa', 'espera');

        await page.getByTestId('viabilidad-forecast-otras').scrollIntoViewIfNeeded();
        await expect(etapa).toHaveAttribute('data-etapa', 'entrando');
        await expect(etapa).toHaveAttribute('data-etapa', 'completa');
        const grafica = page.getByTestId('viabilidad-grafica');
        await expect(grafica).toHaveAttribute('data-estado', 'listo');
        const diferencia = grafica.locator('text', { hasText: /^\+\d+,\d %$/ });
        await expect(diferencia).toHaveCount(1);
        await expect(diferencia).not.toHaveCSS('fill', /rgba\(.*, 0\)|none/);
        await expect(diferencia).toHaveCSS('fill-opacity', '1');
        await expect(grafica).toContainText('Tendencia de corto plazo');
        await expect(grafica).not.toContainText('Competidor');

        await page.getByTestId('viabilidad-abrir-grafica').click();
        await expect(page).toHaveURL(/\/grafica$/);
        await expect(page.getByTestId('grafica-forecast')).toHaveAttribute('aria-pressed', 'true');
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar \(1\)/);
    });

    test('CA-12-02 «Evalúa la viabilidad» por escrito abre la pantalla con lo digitado sin guardar', async ({ page }) => {
        await abrirSoMovilConChat(page);
        await page.getByTestId('somovil-nueva_1-m1').click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('99999');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);

        await pedir(page, 'Evalúa la viabilidad');

        await expect(page).toHaveURL(/\/viabilidad$/);
        await listo(page);
        await expect(page.getByTestId('sin-guardar')).toBeHidden();
        await expect(page.getByTestId('planeacion-viabilidad-veredicto')).toContainText('1 cambio(s) sin guardar');
        await expect(page.getByTestId('viabilidad-mensualizacion')).toContainText('Enero · mercado');
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Analista → Evaluar viabilidad');
        const conclusion = await page.getByTestId('viabilidad-conclusion').innerText();
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText(conclusion);
    });

    test('CA-12-04 una participación dicha se evalúa como supuesto y se puede quitar', async ({ page }) => {
        await abrirSoMovilConChat(page);
        await pedir(page, '¿Es viable 40 % para Marca C?');

        await expect(page).toHaveURL(/participacion=40/);
        await listo(page);
        await expect(page.getByTestId('viabilidad-veredicto')).toHaveText(/Poco viable/);
        await page.getByTestId('viabilidad-quitar-supuesto').click();
        await expect(page).toHaveURL(/\/viabilidad$/);
        await expect(page.getByTestId('viabilidad-conclusion')).not.toContainText('supuesta');
    });

    test('CA-12-05 fijar una participación no cambia de pantalla: ofrece ver la evaluación', async ({ page }) => {
        await abrirSoMovilConChat(page);
        await pedir(page, 'Fija la participación de Marca C en 12 %');
        const boton = page.getByTestId('asistente-mensaje-1-evaluacion');
        await expect(boton).toBeVisible();
        await expect(page).toHaveURL(/\/so-movil$/);

        await boton.click();
        await expect(page).toHaveURL(/\/viabilidad$/);
        await listo(page);
        await expect(page.getByTestId('viabilidad-techo')).toContainText('12,0 %');
    });
});
