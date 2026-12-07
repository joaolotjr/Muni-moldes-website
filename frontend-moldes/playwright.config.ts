import { defineConfig, devices } from '@playwright/test';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { API_PORT, ADMIN, SITE_PORT, SITE_URL } from './e2e/env';

/**
 * Testes de ponta a ponta (item 5.3 do plano): um navegador de verdade usando
 * o site e o painel, com a API e um banco só de testes.
 *
 *   npm run e2e
 *
 * O Playwright sobe sozinho:
 *   - a API (backend-moldes/dist, já compilada) na porta 3334, com o banco
 *     "muni_e2e" zerado a cada rodada e as fotos numa pasta temporária;
 *   - o site (Vite) na porta 3100, apontando para essa API.
 * Nada disso toca no banco, nas fotos ou nas portas do ambiente de
 * desenvolvimento (3000 e 3333).
 *
 * Banco: no CI, vem das variáveis E2E_DB_*. No Pi, de backend-moldes/.env
 * (mesmo Postgres), trocando só o nome do banco para muni_e2e.
 *
 * Navegador: no CI, o Chromium que o Playwright instala. No Pi, o Brave
 * (E2E_BROWSER_PATH, ou /usr/bin/brave-browser se existir).
 */

function readEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {};
  return Object.fromEntries(
    readFileSync(path, 'utf8')
      .split('\n')
      .map((line) => /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line))
      .filter((match): match is RegExpExecArray => match !== null)
      .map((match) => [match[1], match[2].replace(/^(['"])(.*)\1$/, '$2')]),
  );
}

const local = readEnvFile('../backend-moldes/.env');
const db = {
  DB_HOST: process.env.E2E_DB_HOST ?? local.DB_HOST ?? 'localhost',
  DB_PORT: process.env.E2E_DB_PORT ?? local.DB_PORT ?? '5432',
  DB_USER: process.env.E2E_DB_USER ?? local.DB_USER ?? 'postgres',
  DB_PASSWORD: process.env.E2E_DB_PASSWORD ?? local.DB_PASSWORD ?? '',
  DB_NAME: process.env.E2E_DB_NAME ?? 'muni_e2e',
};

// A API roda nesta pasta: as fotos vão para ./uploads daqui, e não há .env para
// ela carregar (nada de chave da DeepL ou do armazenamento de verdade).
const apiDir = 'e2e/.api';
rmSync(apiDir, { recursive: true, force: true });
mkdirSync(apiDir, { recursive: true });

const browserPath =
  process.env.E2E_BROWSER_PATH ?? (!process.env.CI && existsSync('/usr/bin/brave-browser') ? '/usr/bin/brave-browser' : undefined);

export default defineConfig({
  testDir: './e2e',
  // Um teste por vez: todos usam o mesmo banco, e o Pi é pequeno.
  workers: 1,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: SITE_URL,
    locale: 'pt-BR',
    // Sem a animação de abertura do site.
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    launchOptions: browserPath ? { executablePath: browserPath, args: ['--no-sandbox'] } : {},
  },
  projects: [
    // Cria os dados de exemplo e guarda o login do administrador.
    { name: 'setup', testMatch: /setup\.ts$/ },
    {
      name: 'celular',
      testMatch: /\.spec\.ts$/,
      dependencies: ['setup'],
      use: { ...devices['Pixel 7'] },
    },
  ],
  webServer: [
    {
      command: 'node ../reset-db.mjs && node ../../../backend-moldes/dist/main.js',
      cwd: apiDir,
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      stderr: 'pipe',
      env: {
        ...db,
        NODE_ENV: 'development',
        PORT: String(API_PORT),
        DB_MIGRATIONS_RUN: 'true',
        DB_SYNCHRONIZE: 'false',
        JWT_SECRET: 'segredo-apenas-para-os-testes-e2e',
        ADMIN_NAME: ADMIN.name,
        ADMIN_EMAIL: ADMIN.email,
        ADMIN_PASSWORD: ADMIN.password,
        SITE_URL,
        CORS_ORIGINS: SITE_URL,
        COOKIE_SECURE: 'false',
        S3_BUCKET: '',
        DEEPL_API_KEY: '',
        TOTP_ENCRYPTION_KEY: '',
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: `npx vite --port ${SITE_PORT} --strictPort`,
      url: SITE_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      stdout: 'ignore',
      env: { VITE_API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});

