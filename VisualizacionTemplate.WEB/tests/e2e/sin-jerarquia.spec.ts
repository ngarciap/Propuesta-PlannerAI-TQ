import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';

const RAIZ = resolve(import.meta.dirname, '../../..');
const API = resolve(RAIZ, readdirSync(RAIZ).find((n) => n.endsWith('.API')) ?? '');
const PYTHON = [resolve(API, '.venv/Scripts/python.exe'), resolve(API, '.venv/bin/python')].find(existsSync) ?? 'python';

// Agrega a la base sintética del E2E: Marca A también en Antigripales y Protección solar también en Vitaminas, solo en Ecuador · Institucional.
const SEMBRAR = `
import os, sys
import pandas as pd
ruta = os.path.join(sys.argv[1], "data", "base_plana.parquet")
df = pd.read_parquet(ruta)
aqui = (df["pais"] == "Ecuador") & (df["tipo_venta"] == "Institucional")
nuevas = [df[aqui & (df["marca"] == "Marca C")].assign(marca="Marca A"), df[aqui & (df["mercado"] == "Protección solar")].assign(linea="Vitaminas")]
df = pd.concat([df, *nuevas]).drop_duplicates(["periodo", "pais", "tipo_venta", "linea", "mercado", "marca"])
df.to_parquet(ruta + ".nuevo", index=False)
os.replace(ruta + ".nuevo", ruta)
`;

test.describe('Datos sin jerarquía de producto', () => {
    test.beforeAll(() => {
        const { BE_PARQUET_DIR } = JSON.parse(process.env.E2E_ENTORNO_API ?? '{}') as Record<string, string>;
        const r = spawnSync(PYTHON, ['-c', SEMBRAR, BE_PARQUET_DIR], { encoding: 'utf8' });
        expect(r.stderr).toBe('');
        expect(r.status).toBe(0);
    });

    test('CA-01-06 el Planner planea una marca en uno de sus dos mercados, guarda y al volver el otro no cambió', async ({ page }) => {
        const abrir = async () => {
            await page.goto('/planeacion');
            await page.getByTestId('contexto-pais').selectOption('Ecuador');
            await page.getByTestId('contexto-tipo-venta').selectOption('Institucional');
            await page.getByTestId('contexto-linea').selectOption('Analgésicos');
            await expect(page.getByTestId('marca-marca-a-(antigripales)')).toBeVisible();
            await expect(page.getByTestId('planeacion-cuadricula')).toHaveAttribute('data-estado', 'listo');
        };
        const antigripales = page.getByTestId('celda-marca-marca-a-(antigripales)-participacion-3');
        const dolor = page.getByTestId('celda-marca-marca-a-(dolor-y-fiebre)-participacion-3');
        await abrir();
        const previa = await dolor.textContent();

        await antigripales.click();
        await page.getByTestId('celda-marca-marca-a-(antigripales)-participacion-3-input').fill('7,5');
        await page.getByTestId('celda-marca-marca-a-(antigripales)-participacion-3-input').press('Enter');
        await expect(antigripales).toHaveText('7,5 %');
        await page.getByTestId('planeacion-guardar').click();
        await expect(page.getByTestId('planeacion-guardar')).toBeDisabled();

        await abrir();
        await expect(antigripales).toHaveText('7,5 %');
        await expect(dolor).toHaveText(previa!);
    });

    test('CA-09-35 un mercado en dos líneas se ve sumado y se edita al elegir la línea', async ({ page }) => {
        await page.goto('/so-movil');
        await page.getByTestId('somovil-pais').selectOption('Ecuador');
        await page.getByTestId('somovil-tipo-venta').selectOption('Institucional');
        await page.getByTestId('somovil-linea').selectOption('');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');

        await expect(page.getByTestId('somovil-estado-edicion')).toContainText('está en varias líneas: elija la línea');
        await expect(page.getByTestId('somovil-nueva_1-m1')).not.toHaveAttribute('tabindex');
        const anual = async () => Number((await page.getByTestId('somovil-real_1-ano').textContent())!.replace(/\D/g, ''));
        const sumado = await anual();

        await page.getByTestId('somovil-linea').selectOption('Vitaminas');
        await page.getByTestId('somovil-mercado').selectOption('Protección solar');
        await expect(page.getByTestId('somovil-nueva_1-m1')).toHaveAttribute('tabindex', '0');
        const una = await anual();
        expect(una).toBeGreaterThan(0);
        expect(Math.abs(sumado - 2 * una)).toBeLessThanOrEqual(1);
    });
});
