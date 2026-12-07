import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Testes de unidade do frontend (Vitest + Testing Library), item 5.3 do plano.
 * Rodam num navegador simulado (jsdom), sem servidor nem API.
 *   npm test          roda uma vez
 *   npm run test:watch  roda de novo a cada alteração
 */
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
    unstubGlobals: true,
  },
});
