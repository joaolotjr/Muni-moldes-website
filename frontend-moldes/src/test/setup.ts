import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Cada teste começa com o navegador limpo: sem tela montada e sem nada guardado.
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});
