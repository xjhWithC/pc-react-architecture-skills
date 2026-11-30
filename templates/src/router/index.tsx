import { Suspense, lazy } from 'react';
import { createBrowserRouter } from 'react-router-dom';

import type { MenuEntry } from '@/layouts/SideMenu';
import { Loading } from '@/shared/components/Loading';

import { RouteErrorBoundary } from './ErrorBoundary';
import { IndexRedirect, PublicOnly, RequireAuth, RequirePerm } from './guards';
import { appRoutes, fallbackRoute, publicRoutes } from './routes';

/**
 * 装配路由：路由层负责"页面注册 + 守卫 + 懒加载 + 错误边界"。
 * 菜单数据由路由层算好，以 props 传给外壳层 —— 外壳不反向 import 路由层（依赖方向：路由 → 外壳）。
 *
 * 两种 lazy 一起决定首屏体积：
 *   · 登录页/业务页 lazy：匿名首屏只有登录页；
 *   · 外壳 AppShell 也是路由级 lazy：登录/匿名首屏不加载侧栏+顶栏+标签栏那一整套 AntD 组件。
 * 体积门禁（scripts/gates/check_size.mjs）统计 dist/index.html 的静态入口图，就是这条边界。
 */
const AppShell = lazy(() => import('@/layouts/AppShell'));

const menuEntries: MenuEntry[] = appRoutes
  .filter((route) => route.handle.menu)
  .map((route) => ({ path: route.path, title: route.handle.title, iconKey: route.handle.icon }));

export const router = createBrowserRouter([
  ...publicRoutes.map(({ path, handle, Component }) => ({
    path,
    element: (
      <PublicOnly>
        <Suspense fallback={<Loading tip="正在加载…" minHeight="100vh" />}>
          <Component />
        </Suspense>
      </PublicOnly>
    ),
    handle,
  })),
  {
    path: '/',
    element: (
      <RequireAuth>
        <Suspense fallback={<Loading tip="正在加载工作台…" minHeight="100vh" />}>
          <AppShell menuEntries={menuEntries} />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <IndexRedirect /> },
      ...appRoutes.map(({ path, handle, Component }) => ({
        path,
        element: (
          <RequirePerm perm={handle.perm}>
            <Suspense fallback={<Loading tip="正在加载页面…" />}>
              <Component />
            </Suspense>
          </RequirePerm>
        ),
        handle,
      })),
    ],
  },
  {
    path: fallbackRoute.path,
    element: (
      <Suspense fallback={<Loading tip="正在加载…" minHeight="100vh" />}>
        <fallbackRoute.Component />
      </Suspense>
    ),
    handle: fallbackRoute.handle,
  },
]);
