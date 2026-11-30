import { fileURLToPath, URL } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'jsdom',
    environmentOptions: {
      jsdom: {
        url: 'http://localhost:5173/',
      },
    },
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/component/**/*.test.{ts,tsx}'],
    css: false,
    restoreMocks: true,
    // AntD + jsdom 的组件测试在慢机器/CI 上首渲染可能 >5s（默认 timeout 太紧会假红）
    testTimeout: 20_000,
    hookTimeout: 20_000,
    /* 覆盖率是**可选**门禁：只在 `pnpm test:coverage` 时生效。
       默认 `pnpm test` 不跑它 —— 新工程测试少，一上来就卡阈值只会逼人删门禁。
       口径与 SKILL.md G6 一致：只要求基础层/能力层（api/shared/stores/hooks）的行覆盖。 */
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      include: ['src/api/**', 'src/shared/**', 'src/stores/**', 'src/features/*/hooks.ts'],
      exclude: ['**/*.d.ts', 'src/mocks/**', 'src/api/schema.d.ts'],
      thresholds: {
        lines: 70,
      },
    },
  },
});
