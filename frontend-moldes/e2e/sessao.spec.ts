import { expect, test, type Page } from '@playwright/test';
import { ADMIN, ADMIN_STATE } from './env';
import { login } from './helpers';

/**
 * Simula que a última atividade foi há algum tempo, deixando `msLeft` até o
 * painel sair. É o mesmo registro que o painel consulta a cada segundo (e que
 * vale para todas as abas). Mais confiável que adiantar o relógio do navegador.
 */
const idleFor = (page: Page, msLeft: number) =>
  page.evaluate((left) => {
    const idleMs = (Number(localStorage.getItem('session_idle_minutes')) || 5) * 60_000;
    localStorage.setItem('session_last_activity', String(Date.now() - idleMs + left));
  }, msLeft);

test('painel avisa no último minuto e sai por inatividade', async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);

  // Faltando 50 s: aparece o aviso com a contagem.
  await idleFor(page, 50_000);
  const warning = page.getByRole('alertdialog', { name: 'Você ainda está aí?' });
  await expect(warning).toBeVisible();
  await expect(warning).toContainText(/0:(4\d|50)/);

  // "Continuar conectado" fecha o aviso e recomeça o prazo.
  await warning.getByRole('button', { name: 'Continuar conectado' }).click();
  await expect(warning).toBeHidden();
  await page.waitForTimeout(2_000);
  await expect(warning).toBeHidden();

  // Prazo vencido: volta para o login, com o motivo.
  await idleFor(page, -1_000);
  await expect(page).toHaveURL(/\/admin\/login\?motivo=inatividade/);
});

test.describe('login reaproveitado', () => {
  test.use({ storageState: ADMIN_STATE });
  test('o estado salvo pelo setup abre o painel direto', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Olá/ })).toBeVisible();
  });
});
