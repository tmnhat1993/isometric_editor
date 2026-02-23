import { defineConfig } from 'vite';

export default defineConfig({
  base: '/isometric_editor/dist/',
  root: '.',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: 'index.html',
    },
  },
});
