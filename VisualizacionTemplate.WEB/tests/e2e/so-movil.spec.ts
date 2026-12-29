import { expect, test } from '@playwright/test';
import { abrirMenu } from './menu';
import { dictar } from './voz-falsa';

test.describe('SO Móvil', () => {
    test('CA-09-03 CA-09-22 el Planner digita la Nueva Proyección de un mercado, la guarda y la cuadrícula la muestra', async ({ page }) => {
        await page.goto('/');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-somovil').click();

        const informe = page.getByTestId('planeacion-somovil-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('somovil-mercado')).toHaveValue('Antigripales');
        await expect(page.getByTestId('somovil-marca')).toHaveValue('Marca C');
        await expect(page.getByTestId('somovil-ritmo-t2-prom')).not.toHaveText('—');

        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Dolor y fiebre');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const totalAntes = await page.getByTestId('somovil-nueva_1-ano').textContent();

        await page.getByTestId('somovil-nueva_1-m1').click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('99999');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');

        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('99.999');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('1 mes(es) fijado(s)');
        await expect(page.getByTestId('somovil-nueva_1-ano')).not.toHaveText(totalAntes ?? '');
        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);
        await expect(page.getByTestId('somovil-guardar')).toBeDisabled();

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();
        await page.getByTestId('contexto-tipo-venta').selectOption('Institucional');
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('celda-mercado-dolor-y-fiebre-1')).toHaveText('99.999');
    });

    test('CA-09-11 CA-09-12 CA-09-13 lo digitado queda en amarillo, se guarda en la base y deshacer vuelve a lo guardado', async ({ page }) => {
        await page.goto('/');
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-somovil').click();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-linea').selectOption('Vitaminas');
        await page.getByTestId('somovil-mercado').selectOption('Multivitamínicos');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const enero = page.getByTestId('somovil-nueva_1-m1');
        const febrero = page.getByTestId('somovil-nueva_1-m2');
        const marzo = page.getByTestId('somovil-nueva_1-m3');
        const febreroForecast = await febrero.textContent();
        const marzoForecast = await marzo.textContent();

        await enero.click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('77777');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');

        await expect(enero).toHaveText('77.777');
        await expect(enero).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);

        await page.getByTestId('somovil-guardar').click();
        await expect(enero).not.toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-deshacer')).toBeDisabled();

        await febrero.click();
        await page.getByTestId('somovil-nueva_1-m2-input').fill('55555');
        await page.getByTestId('somovil-nueva_1-m2-input').press('Enter');
        await expect(febrero).toHaveClass(/bg-pending-soft/);
        await marzo.click();
        await page.getByTestId('somovil-nueva_1-m3-input').fill('44444');
        await page.getByTestId('somovil-nueva_1-m3-input').press('Enter');
        await expect(marzo).toHaveClass(/bg-pending-soft/);
        await page.getByTestId('somovil-deshacer').click();
        await expect(febrero).toHaveText(febreroForecast ?? '');
        await expect(marzo).toHaveText(marzoForecast ?? '');
        await expect(enero).toHaveText('77.777');
        await expect(page.getByTestId('somovil-mercado')).toHaveValue('Multivitamínicos');
        await expect(page.getByTestId('somovil-deshacer')).toBeDisabled();

        await page.reload();
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-linea').selectOption('Vitaminas');
        await page.getByTestId('somovil-mercado').selectOption('Multivitamínicos');
        await expect(enero).toHaveText('77.777');
        await expect(enero).not.toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('1 mes(es) fijado(s)');
    });

    test('CA-09-24 CA-09-26 CA-11-16 el Planner digita un mes estimado, lo guarda y lo ven la Gráfica y la cuadrícula', async ({ page }) => {
        await page.goto('/so-movil');
        const informe = page.getByTestId('planeacion-somovil-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-linea').selectOption('Analgésicos');
        await page.getByTestId('somovil-mercado').selectOption('Dolor y fiebre');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s) en Dolor y fiebre');
        await expect(informe).toHaveAttribute('data-estado', 'listo');

        const noviembre = page.getByTestId('somovil-nueva_0-m11');
        const digitar = async (texto: string) => {
            await noviembre.click();
            await page.getByTestId('somovil-nueva_0-m11-input').fill(texto);
            await page.getByTestId('somovil-nueva_0-m11-input').press('Enter');
        };
        const inicial = (await noviembre.textContent())!;
        const [trimestre, ano, de2027] = await Promise.all(['nueva_0-t4', 'nueva_0-ano', 'nueva_1-ano'].map((c) => page.getByTestId(`somovil-${c}`).textContent()));
        await expect(noviembre).toHaveAttribute('tabindex', '0');
        await expect(page.getByTestId('somovil-nueva_0-m10')).not.toHaveAttribute('tabindex');

        await digitar('88888');
        await expect(noviembre).toHaveText('88.888');
        await expect(noviembre).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-nueva_0-t4')).not.toHaveText(trimestre!);
        await expect(page.getByTestId('somovil-nueva_0-ano')).not.toHaveText(ano!);
        await expect(page.getByTestId('somovil-nueva_1-ano')).toHaveText(de2027!);

        await digitar('');
        await expect(noviembre).toHaveText(inicial);
        await digitar('88888');
        await expect(noviembre).toHaveText('88.888');
        await page.getByTestId('somovil-escenario').selectOption('4TA. REV.');
        await page.getByTestId('sin-guardar-cancel-button').click();
        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);
        await page.getByTestId('somovil-escenario').selectOption('4TA. REV.');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await expect(noviembre).toHaveText('88.888');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-grafica').click();
        await expect(page.getByTestId('grafica-escenario-2026-11')).toHaveText('88,9');

        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();
        await page.getByTestId('contexto-pais').selectOption('Ecuador');
        await page.getByTestId('contexto-tipo-venta').selectOption('Institucional');
        await page.getByTestId('contexto-ano').selectOption('2026');
        await expect(page.getByTestId('celda-mercado-dolor-y-fiebre-11')).toHaveText('88.888');
    });

    test('CA-09-18 CA-09-19 CA-09-20 el Planner digita participación y evacuación de una marca, guarda y la cuadrícula las muestra', async ({ page }) => {
        const numero = async (id: string) => Number((await page.getByTestId(id).textContent())!.replace(/[.%\s]/g, '').replace(',', '.'));
        await page.goto('/so-movil');
        const informe = page.getByTestId('planeacion-somovil-informe');
        await expect(informe).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-linea').selectOption('Cuidado personal');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('Elija una marca');
        await page.getByTestId('somovil-marca').selectOption('Marca F');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 en Marca F');

        const participacion = 'somovil-participacion-nueva_1';
        const evacuacion = 'somovil-evacuacion-nueva_1';
        await expect(page.getByTestId(`${participacion}-m1`)).toHaveAttribute('tabindex', '0');
        await page.getByTestId(`${participacion}-m1`).click();
        await page.getByTestId(`${participacion}-m1-input`).fill('25,5');
        await page.getByTestId(`${participacion}-m1-input`).press('Enter');
        await expect(page.getByTestId(`${participacion}-m1`)).toHaveText('25,5');
        await expect(page.getByTestId(`${participacion}-m1`)).toHaveClass(/bg-pending-soft/);
        expect(Math.abs(await numero(`${evacuacion}-m1`) - 0.255 * await numero('somovil-nueva_1-m1'))).toBeLessThan(1);

        await page.getByTestId(`${evacuacion}-m2`).click();
        await page.getByTestId(`${evacuacion}-m2-input`).fill('1500');
        await page.getByTestId(`${evacuacion}-m2-input`).press('Enter');
        await expect(page.getByTestId(`${evacuacion}-m2`)).toHaveText('1.500');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(2\)/);

        for (const periodo of ['t1', '6m', '9m', 'ano']) {
            const esperada = 100 * await numero(`${evacuacion}-${periodo}`) / await numero(`somovil-nueva_1-${periodo}`);
            expect(Math.abs(await numero(`${participacion}-${periodo}`) - esperada)).toBeLessThan(0.06);
        }

        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);
        await expect(page.getByTestId('somovil-guardar')).toBeDisabled();
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();
        await page.getByTestId('contexto-pais').selectOption('Ecuador');
        await page.getByTestId('contexto-linea').selectOption('Cuidado personal');
        await expect(page.getByTestId('celda-marca-marca-f-participacion-1')).toHaveText('25,5 %');
        await expect(page.getByTestId('celda-marca-marca-f-evacuacion-2')).toHaveText('1.500');
    });

    test('CA-02-01 el asistente trabaja sobre el mercado filtrado y lo pedido queda pendiente en amarillo sin aprobarlo', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await expect(page.getByTestId('asistente-contexto')).toHaveText('Plan: Colombia · Analgésicos · Institucional · 2027');
        await page.getByTestId('asistente-entrada').fill('Llenado de piscina de Marca C en marzo por 500');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Planificador → Registrar evento');

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
    });

    test('CA-02-09 CA-02-10 el Planner copia el forecast: el asistente pregunta la variable y la copia reemplaza lo digitado al instante', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const forecast = await page.getByTestId('somovil-pron_1-m3').textContent();
        await page.getByTestId('somovil-nueva_1-m3').click();
        await page.getByTestId('somovil-nueva_1-m3-input').fill('99999');
        await page.getByTestId('somovil-nueva_1-m3-input').press('Enter');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveText('99.999');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Copia el forecast');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('¿Qué variable: mercado, participación (SOM)');
        await page.getByTestId('asistente-entrada').fill('Mercado');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-3-agente')).toHaveText('Planificador → Copiar forecast');
        await expect(page.getByTestId('propuesta-1-impactos')).toHaveCount(0);
        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveText(forecast ?? '');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(13\)/);

        await page.getByTestId('asistente-entrada').fill('también el SOM');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('propuesta-2')).toContainText('Copiar el forecast: participación');
        await expect(page.getByTestId('propuesta-2')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(25\)/);

        await page.getByTestId('propuesta-2-revertir').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(13\)/);
    });

    test('CA-02-02 el Planner pide por chat una cifra de la Nueva Proyección, se aplica al instante y queda pendiente en amarillo', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Pon 1.200 en marzo para Antigripales');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Planificador → Fijar celdas');

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('propuesta-1-impactos')).toHaveCount(0);
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveText('1.200');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
    });

    test('CA-02-03 con un mercado filtrado el asistente trabaja sobre ese mercado sin que el Planner lo nombre', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Pon 2.000 en abril');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Planificador → Fijar celdas');

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('somovil-nueva_1-m4')).toHaveText('2.000');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
    });

    test('CA-02-11 una orden que nombra el mercado fija los doce meses en la unidad de la pantalla', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('deja todos los meses del 2027 para el mercado en 40mil millones');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1-agente')).toHaveText('Planificador → Fijar celdas');

        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveText('40.000');
        await expect(page.getByTestId('somovil-nueva_1-m12')).toHaveText('40.000');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(12\)/);
    });

    test('CA-02-12 CA-02-13 el Planner fija la evacuación por chat, continúa con otro mes y luego pregunta por el mercado', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Pon la evacuación en 500 en marzo');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('Evacuación de Marca C: marzo 500');
        await page.getByTestId('asistente-entrada').fill('y en abril 600');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-3')).toContainText('Evacuación de Marca C: abril 600');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(2\)/);

        await page.getByTestId('asistente-entrada').fill('¿Cómo está el mercado?');
        await page.getByTestId('asistente-enviar').click();
        await expect(page.getByTestId('asistente-mensaje-5-agente')).toHaveText('Analista → Consultar mercado');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(2\)/);
    });

    test('CA-02-04 el Planner fija el total de un trimestre por chat y se reparte entre sus meses', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Pon el trimestre 2 en 9.000');
        await page.getByTestId('asistente-enviar').click();

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('propuesta-1-impactos')).toHaveCount(0);
        await expect(page.getByTestId('somovil-nueva_1-t2')).toHaveText('9.000');
        await expect(page.getByTestId('somovil-nueva_1-m5')).toHaveClass(/bg-pending-soft/);
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(3\)/);
    });

    test('CA-02-05 el Planner pide por chat el crecimiento del año y el total se reparte entre los doce meses', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const totalAntes = await page.getByTestId('somovil-nueva_1-ano').textContent();

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Que crezca el año 8 %');
        await page.getByTestId('asistente-enviar').click();

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('+8,0 % frente a');
        await expect(page.getByTestId('somovil-nueva_1-ano')).not.toHaveText(totalAntes ?? '');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(12\)/);
    });

    test('CA-02-06 el Planner pide por chat el crecimiento de un trimestre y se reparte entre sus meses', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const trimestreAntes = await page.getByTestId('somovil-nueva_1-t3').textContent();

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('asistente-entrada').fill('Pon el crecimiento del trimestre 3 en 2 %');
        await page.getByTestId('asistente-enviar').click();

        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('trimestre 3');
        await expect(page.getByTestId('asistente-mensaje-1')).toContainText('+2,0 % frente a');
        await expect(page.getByTestId('somovil-nueva_1-t3')).not.toHaveText(trimestreAntes ?? '');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(3\)/);
    });

    test('CA-02-07 el Planner conversa por voz: lo dicho se transcribe en el chat, se aplica y la respuesta se lee', async ({ page }) => {
        await dictar(page, 'Pon 1.200 en marzo para Antigripales');
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-escribir').click();
        await page.getByTestId('layout-header-asistente-button').hover();
        await page.getByTestId('layout-header-asistente-hablar').click();

        await expect(page.getByTestId('asistente-mensaje-0')).toContainText('Pon 1.200 en marzo para Antigripales');
        await expect(page.getByTestId('propuesta-1')).toHaveAttribute('data-estado-propuesta', 'aplicada');
        await expect(page.getByTestId('somovil-nueva_1-m3')).toHaveText('1.200');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(1\)/);
        expect(await page.evaluate(() => (globalThis as unknown as { __leido: string }).__leido)).toContain('Queda pendiente hasta');
        await expect(page.getByTestId('layout-header-asistente-hablar')).toHaveAttribute('aria-pressed', 'false');
    });

    test('CA-09-15 CA-09-16 con cifras sin guardar, cambiar el mercado o de pantalla avisa que se perderán', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        await page.getByTestId('somovil-mercado').selectOption('Dolor y fiebre');
        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('0 mes(es) fijado(s)');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');
        const enero = page.getByTestId('somovil-nueva_1-m1');
        await enero.click();
        await page.getByTestId('somovil-nueva_1-m1-input').fill('33333');
        await page.getByTestId('somovil-nueva_1-m1-input').press('Enter');
        await expect(enero).toHaveClass(/bg-pending-soft/);

        await page.getByTestId('somovil-mercado').selectOption('Antigripales');
        await expect(page.getByTestId('sin-guardar')).toContainText('Si no guarda, lo que hizo en esta pantalla se perderá.');
        await page.getByTestId('sin-guardar-cancel-button').click();
        await expect(page.getByTestId('somovil-mercado')).toHaveValue('Dolor y fiebre');
        await expect(enero).toHaveClass(/bg-pending-soft/);

        await page.getByTestId('layout-sidebar-nav-link-inicio').click();
        await expect(page.getByTestId('sin-guardar')).toBeVisible();
        await page.getByTestId('sin-guardar-confirm-button').click();
        await abrirMenu(page);
        await page.getByTestId('layout-sidebar-nav-child-tabla').click();
        await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        await expect(page.getByTestId('celda-mercado-dolor-y-fiebre-1')).not.toHaveText('33.333');
        await expect(page.getByTestId('planeacion-guardar')).toBeDisabled();
    });

    test('CA-09-23 en la Nueva Proyección los reales van en blanco y los estimados y el año siguiente conservan el color', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        const BLANCO = 'rgb(255, 255, 255)';
        for (const [prefijo, mes, trimestre] of [
            ['somovil', 'rgb(218, 238, 243)', 'rgb(146, 205, 220)'],
            ['somovil-evacuacion', 'rgb(249, 223, 235)', 'rgb(237, 155, 194)'],
            ['somovil-participacion', 'rgb(242, 220, 219)', 'rgb(230, 184, 183)'],
        ]) {
            for (const [celda, fondo] of [
                ['nueva_0-m1', BLANCO], ['nueva_0-m10', BLANCO], ['nueva_0-t1', BLANCO], ['nueva_0-t3', BLANCO],
                ['nueva_0-m11', mes], ['nueva_0-m12', mes], ['nueva_0-t4', trimestre], ['nueva_1-m1', mes], ['nueva_1-t1', trimestre],
                ['pron_0-m1', mes],
            ]) await expect(page.getByTestId(`${prefijo}-${celda}`)).toHaveCSS('background-color', fondo);
            for (const fila of ['m1', 'm10', 't1', '6m', '9m']) {
                for (const lado of ['top', 'right', 'bottom', 'left']) {
                    const real = page.getByTestId(`${prefijo}-nueva_0-${fila}`);
                    await expect(real).toHaveCSS(`border-${lado}-color`, 'rgb(166, 166, 166)');
                    await expect(real).toHaveCSS(`border-${lado}-width`, '1px');
                }
            }
        }
    });

    test('las tablas van en orden Mercado, SOM y Evacuación, cada una con sus tres tonos', async ({ page }) => {
        await page.goto('/so-movil');
        await expect(page.getByTestId('planeacion-somovil-informe')).toHaveAttribute('data-estado', 'listo');

        const tablas = await page.locator('table[data-testid^="somovil-tabla-"]').evaluateAll((t) => t.map((x) => x.getAttribute('data-testid')));
        expect(tablas).toEqual(['somovil-tabla-mercado', 'somovil-tabla-participacion', 'somovil-tabla-evacuacion']);
        for (const [prefijo, encabezado, mes, trimestre] of [
            ['somovil', 'rgb(33, 89, 103)', 'rgb(218, 238, 243)', 'rgb(146, 205, 220)'],
            ['somovil-evacuacion', 'rgb(175, 31, 100)', 'rgb(249, 223, 235)', 'rgb(237, 155, 194)'],
            ['somovil-participacion', 'rgb(99, 37, 35)', 'rgb(242, 220, 219)', 'rgb(230, 184, 183)'],
        ]) {
            await expect(page.getByTestId(`${prefijo}-fila-m1`).getByText('ENE', { exact: true })).toHaveCSS('background-color', encabezado);
            await expect(page.getByTestId(`${prefijo}-nueva_1-m1`)).toHaveCSS('background-color', mes);
            await expect(page.getByTestId(`${prefijo}-nueva_1-t1`)).toHaveCSS('background-color', trimestre);
        }
    });

    test('CA-09-29 CA-09-31 CA-09-32 el Planner digita meses seguidos con Enter, copia y pega una cifra, guarda y todo queda', async ({ page }) => {
        const informe = page.getByTestId('planeacion-somovil-informe');
        const abrir = async () => {
            await page.goto('/so-movil');
            await expect(informe).toHaveAttribute('data-estado', 'listo');
            await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
            await page.getByTestId('somovil-linea').selectOption('Vitaminas');
            await page.getByTestId('somovil-mercado').selectOption('Multivitamínicos');
            await expect(page.getByTestId('somovil-estado-edicion')).toContainText('en Multivitamínicos');
            await expect(informe).toHaveAttribute('data-estado', 'listo');
        };
        const mes = (n: number) => page.getByTestId(`somovil-nueva_1-m${n}`);
        await abrir();

        await mes(1).click();
        for (const cifra of ['11111', '22222', '33333', '44444']) {
            await page.keyboard.type(cifra);
            await page.keyboard.press('Enter');
        }
        await expect(page.getByTestId('somovil-nueva_1-m5-input')).toBeFocused();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(4\)/);

        await mes(2).click();
        await page.keyboard.press('ControlOrMeta+C');
        await mes(6).click();
        await page.keyboard.press('ControlOrMeta+V');
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar \(5\)/);
        await page.getByTestId('somovil-guardar').click();
        await expect(page.getByTestId('somovil-guardar')).toHaveText(/Guardar$/);

        await abrir();
        for (const [n, texto] of [[1, '11.111'], [2, '22.222'], [3, '33.333'], [4, '44.444'], [6, '22.222']] as const) {
            await expect(mes(n)).toHaveText(texto);
        }
    });
});
