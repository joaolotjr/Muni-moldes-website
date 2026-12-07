import { expect, test as setup } from '@playwright/test';
import { ADMIN, ADMIN_STATE, API_URL, SEED } from './env';
import { apiJson, login, PHOTO } from './helpers';

/**
 * Roda antes dos testes: entra como administrador (o primeiro admin é criado
 * pela API a partir de ADMIN_EMAIL/ADMIN_PASSWORD, no banco vazio), cria a
 * categoria e os produtos de exemplo e guarda o login para os outros testes.
 */
setup('login do administrador e dados de exemplo', async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  const api = page.request;

  const collection = await apiJson<{ id: string }>(api, 'post', '/collections', { ...SEED.collection, is_active: true });

  for (const item of SEED.products) {
    const product = await apiJson<{ id: string }>(api, 'post', '/products', {
      ...item,
      description: `Molde de teste ${item.code}.`,
      collection_id: collection.id,
      collection_ids: [collection.id],
      is_active: true,
    });
    const upload = await api.post(`${API_URL}/products/${product.id}/images`, {
      multipart: { file: PHOTO, isCover: 'true' },
    });
    expect(upload.ok(), await upload.text()).toBe(true);
  }

  await page.context().storageState({ path: ADMIN_STATE });
});
