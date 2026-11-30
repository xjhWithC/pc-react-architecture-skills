import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App as AntdApp, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { setupServer } from 'msw/node';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { PERMS } from '@/api/permissions';
import ExampleListPage from '@/features/example/pages/ExampleListPage';
import { handlers } from '@/mocks/handlers';
import { useSessionStore } from '@/stores/session';

/**
 * 组件测试纪律：
 * - 用真实请求层 + MSW 拦截（不 mock 自己的 api 模块，否则等于没测请求层）；
 * - 用 createMemoryRouter（数据路由）：PageContainer 读 useMatches 的 handle.title 是设计使然；
 * - 用 getByLabelText / getByRole 选择器，断言"用户看到什么"；
 * - 每个用例独立 QueryClient（retry: false，避免错误用例重试拖慢）。
 */
const server = setupServer(...handlers);

beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterAll(() => {
  server.close();
});

beforeEach(() => {
  useSessionStore.setState({
    status: 'authenticated',
    accessToken: 'mock-access:admin',
    user: { id: 'u-admin', name: '管理员', username: 'admin', roles: ['admin'], perms: [PERMS.exampleRead] },
    perms: [PERMS.exampleRead, PERMS.exampleCreate, PERMS.exampleDelete],
  });
});

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>;
}

function renderPage(initialEntry = '/example') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        path: '/example',
        element: (
          <>
            <LocationProbe />
            <ExampleListPage />
          </>
        ),
        handle: { title: '示例列表' },
      },
    ],
    { initialEntries: [initialEntry] },
  );
  return render(
    <ConfigProvider locale={zhCN}>
      <AntdApp>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </AntdApp>
    </ConfigProvider>,
  );
}

describe('ExampleListPage（列表页参考实现）', () => {
  it('加载成功后渲染契约数据（金额/时间按工具格式化）', async () => {
    renderPage();
    expect(await screen.findByText('示例数据 1')).toBeInTheDocument();
    expect(screen.getByText('¥1,000.00')).toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('有 example:create 权限时渲染新建按钮', async () => {
    renderPage();
    await screen.findByText('示例数据 1');
    expect(screen.getByRole('button', { name: /新建示例/ })).toBeInTheDocument();
    // 行操作按权限渲染：admin 有 example:delete，页面上应出现删除按钮（AntD 会给两个汉字加空格）
    expect(screen.getAllByRole('button', { name: /删\s*除/ }).length).toBeGreaterThan(0);
  });

  it('无 example:delete 权限时不渲染删除按钮（元素级权限闸）', async () => {
    useSessionStore.setState({ perms: [PERMS.exampleRead] });
    renderPage();
    await screen.findByText('示例数据 1');
    expect(screen.queryByRole('button', { name: '删除' })).not.toBeInTheDocument();
  });

  it('筛选条件写进 URL，并把分页重置到第 1 页（R5/R6）', async () => {
    const user = userEvent.setup();
    renderPage('/example?page=2');
    await screen.findByText('示例数据 21');

    await user.type(screen.getByLabelText('关键词'), '示例数据 2');
    await user.click(screen.getByRole('button', { name: /查\s*询/ }));

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toContain('page=1');
    });
    expect(screen.getByTestId('location').textContent).toContain('keyword=');
    expect(await screen.findByText('示例数据 2')).toBeInTheDocument();
  });
});
