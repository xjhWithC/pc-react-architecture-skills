import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { useLayoutEffect, useState } from 'react';
import { RouterProvider } from 'react-router-dom';

import { isAuthError, isBizError } from '@/api/errors';
import { router } from '@/router/index';
import { useUiStore } from '@/stores/ui';
import { buildTheme } from '@/theme/antd-theme';

/**
 * TanStack Query 基线（服务端状态唯一入口）：
 * - staleTime 30s：切页面不重新请求（中后台最常见的"闪一下"来源）；
 * - retry：401/业务错不重试（重试只会放大错误），网络错最多 2 次；
 * - refetchOnWindowFocus 关：填表时焦点回来不打断用户；
 * - keepPreviousData 在 useTableQuery 里单独固定（翻页不闪白）。
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      retry: (failureCount, error) => {
        if (isAuthError(error) || isBizError(error)) return false;
        return failureCount < 2;
      },
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: { retry: 0 },
  },
});

export default function App() {
  const theme = useUiStore((state) => state.theme);
  const density = useUiStore((state) => state.density);
  // 首帧用当前 store 值构建（index.html 的内联脚本已经把 data-theme 落到 html 上，读写一致）
  const [antdTheme, setAntdTheme] = useState<ReturnType<typeof buildTheme>>(() => buildTheme(theme, density));

  // AntD 5 的暗色是 algorithm + html[data-theme] 两件事：前者管组件，后者管我们的 CSS 变量。
  // 顺序很重要：**先**把 data-theme 落到 html（CSS 变量才切到目标模式），**再**读语义色构建 token。
  // 这一步必须放在 useLayoutEffect（绘制前同步执行），不能用渲染期副作用，
  // 否则并发渲染被丢弃/重放时会出现"CSS 变量已变暗、AntD 组件还是亮的"。
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    setAntdTheme(buildTheme(theme, density));
  }, [theme, density]);

  return (
    <ConfigProvider locale={zhCN} theme={antdTheme}>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>
  );
}
