import {
  LogoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { Avatar, Breadcrumb, Button, Dropdown, Space, Switch, Tooltip } from 'antd';
import type { MenuProps } from 'antd';
import { useMemo } from 'react';
import { useMatches, useNavigate } from 'react-router-dom';

import { useSessionStore } from '@/stores/session';
import { useTabsStore } from '@/stores/tabs';
import { useUiStore } from '@/stores/ui';
import type { DensityMode } from '@/theme/antd-theme';

type RouteHandle = { title?: string };

/** 顶栏（56px）：折叠开关 + 面包屑 + 主题/密度 + 用户菜单 */
export function TopBar() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const matches = useMatches();
  const user = useSessionStore((state) => state.user);
  const logout = useSessionStore((state) => state.logout);
  const theme = useUiStore((state) => state.theme);
  const density = useUiStore((state) => state.density);
  const siderCollapsed = useUiStore((state) => state.siderCollapsed);
  const toggleTheme = useUiStore((state) => state.toggleTheme);
  const toggleSider = useUiStore((state) => state.toggleSider);
  const setDensity = useUiStore((state) => state.setDensity);
  const resetTabs = useTabsStore((state) => state.reset);

  const breadcrumbItems = useMemo(() => {
    const titles = matches
      .map((match) => (match.handle as RouteHandle | undefined)?.title)
      .filter((title): title is string => Boolean(title));
    return titles.length ? titles.map((title) => ({ title })) : [{ title: '首页' }];
  }, [matches]);

  const densityItems: MenuProps['items'] = [
    { key: 'default', label: '标准密度' },
    { key: 'compact', label: '紧凑密度' },
  ];

  const userItems: MenuProps['items'] = [{ key: 'logout', icon: <LogoutOutlined />, label: '退出登录' }];

  const handleLogout = async (): Promise<void> => {
    try {
      await logout();
    } catch {
      // 登出接口失败也要清本地会话：不能把用户困在"退不出去"的页面里
    } finally {
      queryClient.clear();
      resetTabs();
      navigate('/login', { replace: true });
    }
  };

  return (
    <header className="app-header">
      <div className="app-header__left">
        <Tooltip title={siderCollapsed ? '展开侧栏' : '折叠侧栏'}>
          <Button
            type="text"
            aria-label={siderCollapsed ? '展开侧栏' : '折叠侧栏'}
            icon={siderCollapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={toggleSider}
          />
        </Tooltip>
        <Breadcrumb items={breadcrumbItems} />
      </div>
      <div className="app-header__right">
        <Tooltip title={theme === 'dark' ? '切到亮色' : '切到暗色'}>
          <Switch
            aria-label="切换主题"
            checked={theme === 'dark'}
            checkedChildren="暗"
            unCheckedChildren="亮"
            onChange={toggleTheme}
          />
        </Tooltip>
        <Dropdown
          menu={{
            items: densityItems,
            selectedKeys: [density],
            onClick: ({ key }) => {
              setDensity(key as DensityMode);
            },
          }}
        >
          <Tooltip title="密度">
            <Button type="text" aria-label="界面密度" icon={<SettingOutlined />} />
          </Tooltip>
        </Dropdown>
        <Dropdown
          menu={{
            items: userItems,
            onClick: ({ key }) => {
              if (key === 'logout') void handleLogout();
            },
          }}
        >
          <Button type="text" aria-label="用户菜单">
            <Space>
              <Avatar size="small" icon={<UserOutlined />} />
              <span>{user?.name ?? '未登录'}</span>
            </Space>
          </Button>
        </Dropdown>
      </div>
    </header>
  );
}
