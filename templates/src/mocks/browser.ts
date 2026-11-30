import { setupWorker } from 'msw/browser';

import { handlers } from './handlers';

/** 浏览器端 MSW；只在 VITE_USE_MOCK=true 时被 main.tsx 动态 import */
export const worker = setupWorker(...handlers);

export async function enableMocking(): Promise<void> {
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
    },
  });
}
