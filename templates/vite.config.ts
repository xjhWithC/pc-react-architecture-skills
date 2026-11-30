import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// 说明：
// - 开发期把 /api 代理到本地 Java 后端（真后端模式）；mock 模式下 MSW 在浏览器里拦截 /api，不会走到代理。
// - 不在这里写 base 以外的部署参数；子路径部署只改 base 一处（构建命令不要再传）。
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8088',
        changeOrigin: true,
      },
    },
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
  },
  build: {
    target: 'chrome100',
    sourcemap: false,
    chunkSizeWarningLimit: 800,
  },
});
