import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test.describe('Espacio de planeación', () => {
    test('el Planner fija una cifra, le pide otra al asistente y la revierte', async ({ page }) => {
        await page.goto('/');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();

        const cuadricula = page.getByTestId('planeacion-cuadricula');
        await expect(cuadricula).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('contexto-mercado').selectOption('Dolor y fiebre');
        const evacuacionMarzo = page.getByTestId('celda-marca-marca-a-evacuacion-3');
        const antes = await evacuacionMarzo.textContent();

        await page.getByTestId('celda-marca-marca-a-participacion-3').click();
        await page.getByTestId('celda-marca-marca-a-participacion-3-input').fill('25');
        await page.getByTestId('celda-marca-marca-a-participacion-3-input').press('Enter');

        await expect(page.getByTestId('planeacion-cambios')).toContainText('1 cambio(s)');
        await expect(page.getByTestId('celda-marca-marca-a-participacion-3')).toHaveText('25,0 %');
        await expect(evacuacionMarzo).not.toHaveText(antes ?? '');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Fija la participación de Marca A en 15 %');
        await page.getByTestId('asistente-enviar').click();
        const propuesta = page.getByTestId('propuesta-1');
        await expect(propuesta).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('total-marca-marca-a-participacion-ano')).toHaveText('15,0 %');
        await expect(page.getByTestId('planeacion-cambios')).toContainText('2 cambio(s)');

        await page.getByTestId('propuesta-1-revertir').click();
        await expect(propuesta).toHaveAttribute('data-estado-propuesta', 'revertida');
        await expect(page.getByTestId('planeacion-cambios')).toContainText('1 cambio(s)');
    });

    test('CA-02-25 el Planner sube la evacuación de la línea sin tocar una marca y las demás cambian en la misma proporción', async ({ page }) => {
        await page.goto('/planeacion');
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('contexto-mercado').selectOption('');
        const total = async (clave: string) => Number((await page.getByTestId(`total-${clave}-ano`).textContent())!.replace(/\D/g, ''));
        const claves = ['marca-marca-a-evacuacion', 'marca-marca-b-evacuacion', 'marca-marca-c-evacuacion', 'linea-evacuacion'];
        const [a, b, c, linea] = await Promise.all(claves.map(total));
        const mercado = await total('linea-mercado');
        const som = await page.getByTestId('total-marca-marca-b-participacion-ano').textContent();
        const pedido = linea + Math.round((b + c) / 10);

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill(`Evacuación de la línea en ${pedido} sin tocar Marca A`);
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Planificador → Distribuir total');
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('Sin tocar: Marca A.');
        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');

        await expect.poll(() => total('linea-evacuacion')).toBe(pedido);
        expect(await total(claves[0])).toBe(a);
        expect(Math.abs(await total(claves[1]) - b * 1.1)).toBeLessThanOrEqual(1);
        expect(Math.abs(await total(claves[2]) - c * 1.1)).toBeLessThanOrEqual(1);
        expect(await total('linea-mercado')).toBe(mercado);
        await expect(page.getByTestId('total-marca-marca-b-participacion-ano')).not.toHaveText(som!);

        await page.getByTestId('propuesta-1-revertir').click();
        await expect.poll(() => total('linea-evacuacion')).toBe(linea);
    });

    test('CA-02-26 el Planner cierra el año con un SOM y los meses suben de a poco hasta llegar', async ({ page }) => {
        await page.goto('/planeacion');
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('contexto-mercado').selectOption('');
        const som = async (mes: number) => Number((await page.getByTestId(`celda-marca-marca-a-participacion-${mes}`).textContent())!.replace(/[^\d,]/g, '').replace(',', '.'));
        const antes = await som(12);

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('SOM de Marca A cerrando el año en 20 % y sube proporcionalmente');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toContainText('Planificador → Ajustar gradual');
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('el último real, a 20,0 % en diciembre');
        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');

        await expect.poll(() => som(12)).toBe(20);
        const meses = await Promise.all(Array.from({ length: 12 }, (_, i) => som(i + 1)));
        const pasos = meses.slice(1).map((v, i) => v - meses[i]);
        expect(Math.min(...pasos)).toBeGreaterThan(0);
        expect(Math.max(...pasos) - Math.min(...pasos)).toBeLessThanOrEqual(0.21);

        await page.getByTestId('propuesta-1-revertir').click();
        await expect.poll(() => som(12)).toBe(antes);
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
