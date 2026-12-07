import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { API_URL } from './env';

/** Foto de exemplo (900×900 PNG) usada nos envios. */
export const PHOTO = {
  name: 'molde.png',
  mimeType: 'image/png',
  buffer: readFileSync(new URL('./fixtures/molde.png', import.meta.url)),
};

/** Entra no painel pela tela de login. */
export async function login(page: Page, email: string, password: string) {
  await page.goto('/admin/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: /Entrar no painel/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
  // Espera o painel montar (ele é carregado sob demanda). Antes disso, o
  // controle de inatividade ainda não começou a contar.
  await expect(page.getByRole('heading', { name: /^Olá/ })).toBeVisible();
}

/** Chamada à API com o login do navegador (o cookie de sessão vale para localhost). */
export async function apiJson<T>(request: APIRequestContext, method: 'get' | 'post' | 'delete', path: string, data?: unknown): Promise<T> {
  const response = await request[method](`${API_URL}${path}`, data === undefined ? {} : { data });
  expect(response.ok(), `${method.toUpperCase()} ${path} -> ${response.status()} ${await response.text()}`).toBe(true);
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

/**
 * Troca window.open por um registro: o botão "Enviar pelo WhatsApp" abre uma
 * aba nova, e o teste só precisa saber qual link seria aberto.
 */
export async function captureWindowOpen(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __opened: string[] }).__opened = [];
    window.open = (url?: string | URL) => {
      (window as unknown as { __opened: string[] }).__opened.push(String(url));
      return null;
    };
  });
  return async () => page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
}
