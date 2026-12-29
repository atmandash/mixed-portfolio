import { defineConfig } from 'vite';
import { readdirSync } from 'node:fs';
// Relative paths, so the build runs from any folder or host. Every folder in projects/ is a page.
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: ['index.html', 'start/index.html', ...readdirSync('projects').filter((d) => !d.startsWith('.')).map((d) => `projects/${d}/index.html`)] } },
});
