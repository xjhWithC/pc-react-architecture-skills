import '@testing-library/jest-dom/vitest';

import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

/**
 * jsdom 补齐浏览器 API（AntD 的响应式组件会用到），否则组件测试会因
 * "window.matchMedia is not a function" 之类的问题假红。
 */
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }),
});

class ResizeObserverMock {
  observe(): void {
    // 测试环境不需要真实观察尺寸
  }
  unobserve(): void {
    // 测试环境不需要真实观察尺寸
  }
  disconnect(): void {
    // 测试环境不需要真实观察尺寸
  }
}

Object.defineProperty(window, 'ResizeObserver', { writable: true, value: ResizeObserverMock });

afterEach(() => {
  cleanup();
});
