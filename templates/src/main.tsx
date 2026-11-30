import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import '@/theme/tokens.css';
import '@/theme/base.css';

import App from '@/App';
import { useSessionStore } from '@/stores/session';

/**
 * 装配层（main.tsx）：只做"建应用 + 装 Provider + 会话 bootstrap"，不含业务逻辑。
 * 顺序不能倒：
 *   ① mock 开关打开时先动态 import 并启动 MSW（否则登录请求会打到不存在的后端）；
 *   ② bootstrap 会话（凭 HttpOnly Cookie 续期 + 拉权限）——必须在渲染前完成，
 *      否则会先渲染受保护页面（闪烁 + 无令牌请求）；
 *   ③ createRoot 渲染 App（ConfigProvider / QueryClient / RouterProvider 在 App.tsx）。
 */
async function start(): Promise<void> {
  if (import.meta.env.VITE_USE_MOCK === 'true') {
    const { enableMocking } = await import('@/mocks/browser');
    await enableMocking();
  }

  await useSessionStore.getState().bootstrap();

  const container = document.getElementById('root');
  if (!container) throw new Error('找不到 #root 挂载节点');

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void start();
