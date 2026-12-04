import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  server: {
    port: 3000,
    host: '0.0.0.0',
    // Em produção, o proxy da frente manda estes dois endereços para a API;
    // em desenvolvimento, o Vite faz o mesmo.
    proxy: {
      '/sitemap.xml': 'http://localhost:3333',
      '/robots.txt': 'http://localhost:3333',
    },
  },
  plugins: [react(), tailwindcss()],
});
