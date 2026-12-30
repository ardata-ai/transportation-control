import { defineConfig } from 'vite';

const repo = 'transportation-control';

export default defineConfig(({ command }) => ({
  base: command === 'build' && process.env.GITHUB_PAGES === 'true' ? `/${repo}/` : '/',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  }
}));
