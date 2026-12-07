import { expect, test } from '@playwright/test';
import { SEED } from './env';
import { captureWindowOpen } from './helpers';

const [heart, bear] = SEED.products;

test.describe('visitante', () => {
  test('home mostra os moldes e leva ao catálogo', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText(heart.name).first()).toBeVisible();

    await page.getByRole('link', { name: /Explorar catálogo/i }).click();
    await expect(page).toHaveURL(/\/catalogo$/);
  });

  test('catálogo filtra por categoria e busca por código', async ({ page }) => {
    await page.goto('/catalogo');
    await expect(page.getByText(heart.name).first()).toBeVisible();
    await expect(page.getByText(bear.name).first()).toBeVisible();

    await page.getByRole('searchbox', { name: /Buscar/i }).fill(bear.code);
    await expect(page.getByText(heart.name)).toHaveCount(0);
    await expect(page.getByText(bear.name).first()).toBeVisible();

    await page.getByRole('searchbox', { name: /Buscar/i }).fill('');
    await page.getByRole('button', { name: new RegExp(SEED.collection.name) }).first().click();
    await expect(page).toHaveURL(new RegExp(`colecao=${SEED.collection.slug}`));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(SEED.collection.name);
  });

  test('ficha do molde: foto, dados e orçamento pelo WhatsApp', async ({ page }) => {
    await page.goto(`/molde/${heart.slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heart.name);
    await expect(page.getByText(heart.code).first()).toBeVisible();
    // A foto vem nos tamanhos menores (srcset) gerados no envio.
    await expect(page.locator('img[srcset*="-sm.webp"]').first()).toBeVisible();

    // O link do orçamento deste molde (há também o link geral, no menu).
    const link = page.locator(`a[href^="https://wa.me/"][href*="${encodeURIComponent(heart.code)}"]`).first();
    const message = decodeURIComponent((await link.getAttribute('href'))!.split('?text=')[1]);
    expect(message).toContain(`*${heart.name}* (código ${heart.code})`);
    expect(message).toContain(`/molde/${heart.slug}`);
  });

  test('lista de orçamento com dois moldes vira uma mensagem só', async ({ page }) => {
    const opened = await captureWindowOpen(page);

    // No celular o botão aparece também na barra fixa de baixo: vale o primeiro.
    await page.goto(`/molde/${heart.slug}`);
    await page.getByRole('button', { name: /Adicionar à lista/i }).first().click();
    await expect(page.getByText('Molde adicionado à lista de orçamento.')).toBeVisible();
    await page.goto(`/molde/${bear.slug}`);
    await page.getByRole('button', { name: /Adicionar à lista/i }).first().click();
    await expect(page.getByText('Molde adicionado à lista de orçamento.')).toBeVisible();

    await page.goto('/orcamento');
    await page.getByLabel('Nome').fill('Ana Teste');
    await page.getByRole('button', { name: /Enviar pelo WhatsApp/i }).first().click();

    const [link] = await opened();
    expect(link).toMatch(/^https:\/\/wa\.me\//);
    const message = decodeURIComponent(link.split('?text=')[1]);
    // O coração começa no pedido mínimo (24); o urso, sem mínimo, em 1.
    expect(message).toContain(`${heart.code} ${heart.name} — 24 un.`);
    expect(message).toContain(`${bear.code} ${bear.name} — 1 un.`);
    expect(message).toContain('Nome: Ana Teste');
  });

  test('site em inglês e página 404', async ({ page }) => {
    await page.goto(`/en/mold/${heart.slug}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heart.name);
    await expect(page.locator('html')).toHaveAttribute('lang', /^en/);

    await page.goto('/molde/nao-existe');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Molde não encontrado');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });
});
