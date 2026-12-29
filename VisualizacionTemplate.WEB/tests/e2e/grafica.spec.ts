import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';

test.describe('Gráfica', () => {
    test('CA-11-05 CA-11-08 CA-11-10 el Planner planea sobre la gráfica, guarda y SO Móvil muestra lo mismo', async ({ page }) => {
        await page.goto('/');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-grafica').click();
        const informe = page.getByTestId('planeacion-grafica-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('grafica-mercado')).toHaveValue('Antigripales');
        await expect(page.getByTestId('grafica-marca')).toHaveValue('Marca C');

        await page.getByTestId('grafica-linea').selectOption('Cuidado personal');
        await page.getByTestId('grafica-mercado').selectOption('Protección solar');
        await page.getByTestId('grafica-marca').selectOption('Marca F');
        await expect(page.getByTestId('grafica-estado-edicion')).toContainText('en Marca F');

        const digitar = async (celda: string, texto: string) => {
            await page.getByTestId(celda).click();
            await page.getByTestId(`${celda}-input`).fill(texto);
            await page.getByTestId(`${celda}-input`).press('Enter');
            await expect(page.getByTestId(celda)).toHaveText(texto);
            await expect(page.getByTestId(celda)).toHaveClass(/bg-pending-soft/);
        };
        await digitar('grafica-escenario-2027-12', '88,0');
        await digitar('grafica-obj_escenario-2027-12', '25,0');
        await expect(page.getByTestId('grafica-tabla')).not.toContainText(/evac/i);

        await page.getByTestId('grafica-guardar').click();
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar$/);

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-somovil').click();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-linea').selectOption('Cuidado personal');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');
        await page.getByTestId('somovil-marca').selectOption('Marca F');
        await expect(page.getByTestId('somovil-nueva_1-m12')).toHaveText('88.000');
        await expect(page.getByTestId('somovil-evacuacion-nueva_1-m12')).toHaveText('22.000');
    });

    test('CA-11-09 la Gráfica y SO Móvil comparten el escenario y abren en PPTO', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('somovil-escenario')).toHaveValue('PPTO');
        await page.getByTestId('somovil-escenario').selectOption('2DA. REV.');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-grafica').click();
        await expect(page.getByTestId('grafica-escenario')).toHaveValue('2DA. REV.');
        await expect(page.getByTestId('planeacion-grafica-informe')).toContainText('Mcdo II Rev');
        await page.getByTestId('grafica-escenario').selectOption('4TA. REV.');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-somovil').click();
        await expect(page.getByTestId('somovil-escenario')).toHaveValue('4TA. REV.');

        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-escenario')).toHaveValue('PPTO');
    });

    test('CA-11-14 CA-11-15 el Planner pasa entre SO Móvil y la Gráfica con los mismos filtros y sin perder lo digitado', async ({ page }) => {
        const irA = async (enlace: string, informe: string) => {
            await abrirMenu(page);
            await page.getByTestId(`layout-sidebar-nav-child-${enlace}`).click();
            await expect(page.getByTestId(informe)).toHaveAttribute('data-estado', 'listo');
            await expect(page.getByTestId('sin-guardar')).toBeHidden();
        };
        const filtrosEn = async (prefijo: string, mercado: string, marca: string) => {
            await expect(page.getByTestId(`${prefijo}-linea`)).toHaveValue('Cuidado personal');
            await expect(page.getByTestId(`${prefijo}-mercado`)).toHaveValue(mercado);
            await expect(page.getByTestId(`${prefijo}-marca`)).toHaveValue(marca);
        };
        await page.goto('/so-movil');
        await page.getByTestId('somovil-linea').selectOption('Cuidado personal');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');
        await page.getByTestId('somovil-marca').selectOption('Marca F');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('en Marca F');
        await expect(page.getByTestId('somovil-evacuacion-nueva_1-m11')).toHaveAttribute('tabindex', '0');
        await page.getByTestId('somovil-nueva_1-m11').click();
        await page.getByTestId('somovil-nueva_1-m11-input').fill('77000');
        await page.getByTestId('somovil-nueva_1-m11-input').press('Enter');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)$/);

        await irA('grafica', 'planeacion-grafica-informe');
        await filtrosEn('grafica', 'Protección solar', 'Marca F');
        const noviembre = page.getByTestId('grafica-escenario-2027-11');
        await expect(noviembre).toHaveText('77,0');
        await expect(noviembre).toHaveClass(/bg-pending-soft/);
        await page.getByTestId('grafica-obj_escenario-2027-11').click();
        await page.getByTestId('grafica-obj_escenario-2027-11-input').fill('20,0');
        await page.getByTestId('grafica-obj_escenario-2027-11-input').press('Enter');
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar \(2\)$/);

        await irA('somovil', 'planeacion-somovil-informe');
        await filtrosEn('somovil', 'Protección solar', 'Marca F');
        await expect(page.getByTestId('somovil-nueva_1-m11')).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-evacuacion-nueva_1-m11')).toHaveText('15.400');
        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);

        await page.getByTestId('somovil-marca').selectOption('');
        await expect(page.getByTestId('somovil-marca')).toHaveValue('');
        await irA('grafica', 'planeacion-grafica-informe');
        await filtrosEn('grafica', 'Protección solar', '');
        await expect(noviembre).toHaveText('77,0');
    });

    test('CA-11-11 las filas que se planean llevan el fondo de su variable y lo digitado sigue en amarillo', async ({ page }) => {
        await page.goto('/grafica');
        await expect(page.getByTestId('planeacion-grafica-informe')).toHaveAttribute('data-estado', 'listo');

        for (const [fila, fondo] of [
            ['escenario', 'rgb(218, 238, 243)'], ['obj_escenario', 'rgb(242, 220, 219)'], ['real', 'rgb(255, 255, 255)'],
        ]) {
            await expect(page.getByTestId(`grafica-fila-${fila}`)).toHaveCSS('background-color', fondo);
            await expect(page.getByTestId(`grafica-fila-${fila}`).getByRole('rowheader')).toHaveCSS('background-color', fondo);
        }

        const enero = page.getByTestId('grafica-escenario-2027-01');
        await enero.click();
        await page.getByTestId('grafica-escenario-2027-01-input').fill('70,0');
        await page.getByTestId('grafica-escenario-2027-01-input').press('Enter');
        await expect(enero).toHaveCSS('background-color', 'rgb(255, 246, 199)');
    });

    test('CA-11-13 la gráfica crece hasta llenar el alto de la pantalla sin obligar a desplazarse', async ({ page }) => {
        const alto = async () => (await page.getByTestId('grafica-chart').boundingBox())!.height;
        await page.setViewportSize({ width: 1920, height: 1000 });
        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');
        const antes = await alto();
        expect(antes).toBeGreaterThan(250);

        await page.setViewportSize({ width: 1920, height: 1100 });

        await expect.poll(alto).toBeGreaterThan(antes + 50);
        await expect.poll(async () => await alto() - (await page.getByTestId('grafica-chart').locator('svg').boundingBox())!.height).toBeLessThan(1);
        await expect(page.getByText('Cierre Mercados')).toBeInViewport({ ratio: 1 });
        const pagina = (await page.locator('html').boundingBox())!;
        expect(pagina.height).toBeLessThanOrEqual(1100);
    });

    test('CA-11-01 cada columna de la tabla queda debajo de su mes en la gráfica', async ({ page }) => {
        await page.setViewportSize({ width: 1920, height: 1080 });
        await page.goto('/grafica');
        await expect(page.getByTestId('grafica-chart')).toHaveAttribute('data-estado', 'listo');

        const chart = page.getByTestId('grafica-chart');
        await abrirMenu(page);
        await expect.poll(async () => (await chart.boundingBox())!.width).toBeLessThan(1700);
        await page.getByTestId('layout-header-menu-button').click();
        const marco = async () => (await chart.boundingBox())!.width - (await chart.locator('svg').boundingBox())!.width;
        await expect.poll(async () => (await chart.boundingBox())!.width).toBeGreaterThan(1700);
        await expect.poll(marco).toBeLessThan(1);
        const caja = (await chart.boundingBox())!;
        const primera = (await page.getByTestId('grafica-real-2021').boundingBox())!;
        const ultima = (await page.getByTestId('grafica-real-2027-12').boundingBox())!;

        expect(Math.abs(primera.x - (caja.x + caja.width * 0.095))).toBeLessThan(2);
        expect(Math.abs(ultima.x + ultima.width - (caja.x + caja.width * (1 - 0.0386)))).toBeLessThan(2);
    });

    test('CA-11-17 CA-11-18 el Planner digita meses seguidos con Enter, copia y pega una cifra, guarda y todo queda', async ({ page }) => {
        const informe = page.getByTestId('planeacion-grafica-informe');
        const abrir = async () => {
            await page.goto('/grafica');
            await expect(informe).toHaveAttribute('data-estado', 'listo');
            await page.getByTestId('grafica-tipo-venta').selectOption('Institucional');
            await page.getByTestId('grafica-linea').selectOption('Cuidado personal');
            await page.getByTestId('grafica-mercado').selectOption('Protección solar');
            await expect(page.getByTestId('grafica-estado-edicion')).toContainText('en Protección solar');
            await expect(informe).toHaveAttribute('data-estado', 'listo');
        };
        const mes = (n: number) => page.getByTestId(`grafica-escenario-2027-0${n}`);
        await abrir();

        await mes(1).click();
        for (const cifra of ['11,1', '22,2', '33,3']) {
            await page.keyboard.type(cifra);
            await page.keyboard.press('Enter');
        }
        await expect(page.getByTestId('grafica-escenario-2027-04-input')).toBeFocused();
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar \(3\)/);

        await mes(2).click();
        await page.keyboard.press('ControlOrMeta+C');
        await mes(5).click();
        await page.keyboard.press('ControlOrMeta+V');
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar \(4\)/);
        await page.getByTestId('grafica-guardar').click();
        await expect(page.getByTestId('grafica-guardar')).toHaveText(/Guardar$/);

        await abrir();
        for (const [n, texto] of [[1, '11,1'], [2, '22,2'], [3, '33,3'], [5, '22,2']] as const) await expect(mes(n)).toHaveText(texto);
    });

    test('CA-11-19 CA-11-20 el Planner enciende el forecast, que entra en naranja sin mover lo demás, y editar no repite la entrada', async ({ page }) => {
        await page.goto('/grafica');
        const chart = page.getByTestId('grafica-chart');
        await expect(chart).toHaveAttribute('data-estado', 'listo');
        const naranjas = chart.locator('svg path:is([fill="#F28C28"], [fill="#B83A00"])');
        const grises = chart.locator('svg path[fill="#A6A6A6"]');
        const formas = () => grises.evaluateAll((ps) => ps.map((p) => p.getAttribute('d')));
        const altoMinimo = () => naranjas.evaluateAll((ps) => Math.min(...ps.map((p) => p.getBoundingClientRect().height)));
        const antes = await formas();
        await expect(naranjas).toHaveCount(0);
        const fila = page.getByTestId('grafica-fila-forecast');
        await expect(fila).toBeHidden();

        await page.getByTestId('grafica-forecast').click();
        await expect(chart).toHaveAttribute('data-estado', 'cargando');
        await expect(chart).toHaveAttribute('data-estado', 'listo');
        await expect(naranjas).toHaveCount(30);
        expect(await formas()).toEqual(antes);
        await expect(fila).toBeVisible();
        await expect(fila).toHaveCSS('opacity', '1');
        await expect(fila).toHaveCSS('transition-duration', '1s');
        await expect(page.getByTestId('grafica-forecast-2026-11')).toHaveText(/\d,\d/);
        await expect(page.getByTestId('grafica-obj_forecast-2026-11')).toHaveText(/\d,\d/);
        const completo = await altoMinimo();

        const enero = page.getByTestId('grafica-escenario-2027-01');
        await enero.click();
        await page.getByTestId('grafica-escenario-2027-01-input').fill('70,0');
        await page.getByTestId('grafica-escenario-2027-01-input').press('Enter');
        await expect(enero).toHaveClass(/bg-pending-soft/);
        await expect(naranjas).toHaveCount(30);
        expect(await altoMinimo()).toBeGreaterThan(completo / 2);

        await page.getByTestId('grafica-forecast').click();
        await expect(naranjas).toHaveCount(30);
        await expect(naranjas).toHaveCount(0);
        await expect(fila).toBeHidden();
    });

    test('CA-11-21 el recuadro de un mes se ve completo y solo con las series que tienen cifra', async ({ page }) => {
        await page.setViewportSize({ width: 1920, height: 1000 });
        await page.goto('/grafica');
        const chart = page.getByTestId('grafica-chart');
        await expect(chart).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('grafica-forecast').click();
        await expect(chart).toHaveAttribute('data-estado', 'cargando');
        await expect(chart).toHaveAttribute('data-estado', 'listo');
        const recuadro = page.locator('.grafica-recuadro');
        const senalar = async (mes: string) => {
            const celda = (await page.getByTestId(`grafica-real-${mes}`).boundingBox())!;
            const caja = (await chart.boundingBox())!;
            await page.mouse.move(celda.x + celda.width / 2, caja.y + 60);
        };

        await senalar('2026-12');
        await expect(recuadro).toContainText('dic-26');
        await expect(recuadro).toContainText('Mcdo Forecast');
        await expect(recuadro).toContainText('Marca C (Forecast)');
        await expect(recuadro).not.toContainText('Competidor');
        await expect(recuadro.getByText('Marca C (Forecast)')).toBeInViewport({ ratio: 1 });

        await senalar('2026-10');
        await expect(recuadro).toContainText('oct-26');
        await expect(recuadro).toContainText('Competidor');
        await expect(recuadro.getByText('Tendencia de corto plazo')).toBeInViewport({ ratio: 1 });
    });
});
