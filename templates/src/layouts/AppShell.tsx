import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';

import { Loading } from '@/shared/components/Loading';
import { useUiStore } from '@/stores/ui';

import type { MenuEntry } from './SideMenu';
import { SideMenu } from './SideMenu';
import { TabsBar } from './TabsBar';
import { TopBar } from './TopBar';

type AppShellProps = {
  /** 菜单数据由路由层传入（外壳不 import 路由层，依赖方向：路由 → 外壳） */
  menuEntries: MenuEntry[];
};

/**
 * 外壳四块：侧栏（232 / 折叠 64）· 顶栏（56）· 标签栏（40）· 内容区（padding 16/24）。
 * 尺度全部来自 theme/tokens.css 的 --shell-*，本文件不写死像素。
 * 默认导出：路由层对它做路由级 lazy —— 登录/匿名首屏只加载登录页，不加载整套外壳组件。
 */
export default function AppShell({ menuEntries }: AppShellProps) {
  const collapsed = useUiStore((state) => state.siderCollapsed);

  return (
    <div className="app-shell">
      <aside className={collapsed ? 'app-sider app-sider--collapsed' : 'app-sider'}>
        <div className="app-logo">
          <span className="app-logo__mark" aria-hidden="true">
            R
          </span>
          {collapsed ? null : <span>{import.meta.env.VITE_APP_TITLE}</span>}
        </div>
        <div className="app-sider__menu">
          <SideMenu entries={menuEntries} collapsed={collapsed} />
        </div>
      </aside>
      <div className="app-main">
        <TopBar />
        <TabsBar />
        <main className="app-content">
          <Suspense fallback={<Loading tip="正在加载页面…" />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
