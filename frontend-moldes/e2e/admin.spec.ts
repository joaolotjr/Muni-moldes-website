import { expect, test } from '@playwright/test';
import { ADMIN_STATE, API_URL, SEED } from './env';
import { PHOTO } from './helpers';

test.use({ storageState: ADMIN_STATE });

test('administrador cria um molde com foto, vê no catálogo e exclui', async ({ page, browser }) => {
  const name = `Estrela E2E ${Date.now()}`;

  await page.goto('/admin/produtos/novo');
  await page.getByLabel('Nome do produto').fill(name);
  await page.getByLabel('Código de referência').fill('E2E-0099');
  await page.getByLabel('Pedido mínimo').fill('12');
  await page.getByRole('list', { name: 'Categorias do produto' }).getByText(SEED.collection.name).click();
  await page.locator('input[type="file"]').setInputFiles(PHOTO);
  await page.getByRole('button', { name: 'Salvar produto' }).first().click();
  await expect(page.getByText('Produto salvo!')).toBeVisible();

  // Um visitante (sem login) vê o molde novo no catálogo, com a foto.
  const visitor = await browser.newPage();
  await visitor.goto('/catalogo');
  const card = visitor.locator('article', { hasText: name });
  await expect(card).toBeVisible();
  await expect(card.locator('img')).toHaveAttribute('srcset', /-sm\.webp/);
  await visitor.close();

  await page.goto('/admin/produtos');
  await page.getByRole('button', { name: `Excluir ${name}` }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText(name)).toHaveCount(0);

  // Sumiu também do site (o endereço do molde vem do nome).
  const slug = name.toLowerCase().replace(/\s+/g, '-');
  expect((await page.request.get(`${API_URL}/products/${slug}`)).status()).toBe(404);
});
