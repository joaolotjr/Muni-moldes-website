import { expect, test } from '@playwright/test';
import { ADMIN_STATE, API_URL } from './env';
import { apiJson, login } from './helpers';

const limited = {
  name: 'Editora de notícias',
  email: 'noticias@e2e.munimoldes.test',
  password: 'senha-da-editora-e2e',
};

test.describe('permissões', () => {
  let userId: string;

  test.beforeAll(async ({ browser }) => {
    const admin = await browser.newContext({ storageState: ADMIN_STATE });
    const user = await apiJson<{ id: string }>(admin.request, 'post', '/users', { ...limited, permissions: ['news'] });
    userId = user.id;
    await admin.close();
  });

  test.afterAll(async ({ browser }) => {
    const admin = await browser.newContext({ storageState: ADMIN_STATE });
    await apiJson(admin.request, 'delete', `/users/${userId}`);
    await admin.close();
  });

  test('usuário só de notícias não entra em produtos nem em usuários', async ({ page }) => {
    await login(page, limited.email, limited.password);

    await page.goto('/admin/noticias');
    await expect(page.getByRole('heading', { name: 'Você não tem acesso a esta área' })).toHaveCount(0);

    for (const path of ['/admin/produtos', '/admin/usuarios']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: 'Você não tem acesso a esta área' })).toBeVisible();
    }

    // A API confere de novo: a tela é só a primeira barreira.
    expect((await page.request.get(`${API_URL}/users`)).status()).toBe(403);
    expect((await page.request.post(`${API_URL}/products`, { data: { name: 'x', slug: 'x' } })).status()).toBe(403);
  });
});
