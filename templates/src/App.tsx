import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { useEffect, useMemo } from 'react';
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
  const antdTheme = useMemo(() => buildTheme(theme, density), [theme, density]);

  // AntD 5 的暗色是 algorithm + html[data-theme] 两件事：前者管组件，后者管我们的 CSS 变量
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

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
