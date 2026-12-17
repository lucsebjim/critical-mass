import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // t70: the art gallery page is built alongside the game (/gallery.html).
  build: { rollupOptions: { input: { main: 'index.html', gallery: 'gallery.html' } } },
  test: {
    environment: 'node',
  },
});
