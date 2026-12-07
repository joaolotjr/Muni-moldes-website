/**
 * Endereços e login usados pelos testes de ponta a ponta. Tudo aqui vale só
 * para o banco de testes (muni_e2e no Pi, um banco vazio no CI): não são
 * credenciais de verdade.
 */
export const API_PORT = 3334;
export const SITE_PORT = 3100;
export const API_URL = `http://localhost:${API_PORT}`;
export const SITE_URL = `http://localhost:${SITE_PORT}`;

export const ADMIN = {
  name: 'Admin E2E',
  email: 'admin@e2e.munimoldes.test',
  password: 'senha-so-para-os-testes-e2e',
};

/** Login do administrador guardado pelo projeto "setup" e reaproveitado pelos testes. */
export const ADMIN_STATE = 'e2e/.auth/admin.json';

/** Dados que o setup cria no banco de testes. */
export const SEED = {
  collection: { name: 'Bombons E2E', slug: 'bombons-e2e' },
  products: [
    { name: 'Coração E2E', slug: 'coracao-e2e', code: 'E2E-0001', min_order: 24 },
    { name: 'Urso E2E', slug: 'urso-e2e', code: 'E2E-0002', min_order: null },
  ],
};
