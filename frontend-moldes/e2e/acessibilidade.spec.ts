import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ADMIN_STATE, SEED } from './env';

/**
 * Acessibilidade (item 5.6): o axe (o mesmo motor da extensão do navegador)
 * confere as regras WCAG 2.1 A e AA em cada página. O teste falha em problema
 * grave ou crítico; os moderados aparecem na saída, mas não bloqueiam.
 */
async function expectAccessible(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
  // As páginas carregam sob demanda: espera o conteúdo (o título principal) aparecer.
  await expect(page.locator('main h1').first()).toBeVisible();
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
    .analyze();
  const blocking = result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  for (const v of result.violations.filter((item) => !blocking.includes(item))) {
    console.log(`[axe, ${v.impact}] ${path}: ${v.id} (${v.nodes.length}x)`);
  }
  expect(
    blocking.map((v) => `${v.id}: ${v.help} -> ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`),
    `problemas de acessibilidade em ${path}`,
  ).toEqual([]);
}

const publicPages = ['/', '/catalogo', `/molde/${SEED.products[0].slug}`, '/sobre', '/noticias', '/contato', '/orcamento', '/en', '/pagina-que-nao-existe'];
const adminPages = ['/admin', '/admin/produtos', '/admin/produtos/novo', '/admin/colecoes', '/admin/noticias/nova', '/admin/clientes', '/admin/configuracoes', '/admin/usuarios', '/admin/minha-conta'];

test.describe('axe no celular', () => {
  for (const path of publicPages) {
    test(`site ${path}`, async ({ page }) => expectAccessible(page, path));
  }
  test('login do painel', async ({ page }) => expectAccessible(page, '/admin/login'));
});

test.describe('axe no computador', () => {
  test.use({ viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false });
  for (const path of ['/', '/catalogo', `/molde/${SEED.products[0].slug}`]) {
    test(`site ${path}`, async ({ page }) => expectAccessible(page, path));
  }
});

test.describe('axe no painel', () => {
  test.use({ storageState: ADMIN_STATE });
  for (const path of adminPages) {
    test(`painel ${path}`, async ({ page }) => expectAccessible(page, path));
  }
});

test.describe('teclado', () => {
  test.use({ viewport: { width: 1366, height: 900 }, isMobile: false, hasTouch: false });

  test('primeiro Tab mostra "Pular para o conteúdo", que leva ao conteúdo', async ({ page }) => {
    await page.goto('/catalogo');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page.locator('main#conteudo')).toBeFocused();
    // O próximo Tab já está dentro do conteúdo, depois do cabeçalho.
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => document.activeElement?.closest('main') !== null)).toBe(true);
  });

  test('o foco do teclado fica sempre visível', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      const focus = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el || el === document.body) return null;
        const style = getComputedStyle(el);
        return {
          what: `${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 30)}"`,
          visible: (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== 'none',
        };
      });
      if (focus) expect(focus.visible, `sem indicação de foco em ${focus.what}`).toBe(true);
    }
  });
});
