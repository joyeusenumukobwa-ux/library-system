import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Follow the API if its PORT is changed in server/.env.
  const { PORT } = loadEnv(mode, fileURLToPath(new URL('../server', import.meta.url)), 'PORT');
  return {
    plugins: [react()],
    server: { port: 5173, proxy: { '/api': `http://localhost:${PORT || 5000}` } },
  };
});
