import { TableOutlined } from '@ant-design/icons';
import { Menu } from 'antd';
import type { MenuProps } from 'antd';
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useSessionStore } from '@/stores/session';

/** 外壳层只认这份"菜单数据"（由路由层算好后以 props 传入，避免外壳反向 import 路由层） */
export type MenuEntry = {
  path: string;
  title: string;
  perm?: string;
  iconKey?: string;
};

const MENU_ICONS: Record<string, ReactNode> = {
  example: <TableOutlined />,
};

type SideMenuProps = {
  entries: MenuEntry[];
  collapsed: boolean;
};

export function SideMenu({ entries, collapsed }: SideMenuProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const perms = useSessionStore((state) => state.perms);

  // 动态过滤菜单：无权限的路由不出现（但真正的闸门是 RequirePerm + 后端鉴权）
  const visibleEntries = useMemo(
    () => entries.filter((entry) => !entry.perm || perms.includes(entry.perm)),
    [entries, perms],
  );

  const items = useMemo<MenuProps['items']>(
    () =>
      visibleEntries.map((entry) => ({
        key: entry.path,
        icon: entry.iconKey ? MENU_ICONS[entry.iconKey] : undefined,
        label: entry.title,
      })),
    [visibleEntries],
  );

  // 子路由（如 /example/new）也要高亮父菜单 /example
  const selectedKey = useMemo(() => {
    const matched = visibleEntries
      .filter((entry) => location.pathname === entry.path || location.pathname.startsWith(`${entry.path}/`))
      .sort((left, right) => right.path.length - left.path.length)[0];
    return matched?.path ?? '';
  }, [visibleEntries, location.pathname]);

  return (
    <Menu
      mode="inline"
      inlineCollapsed={collapsed}
      selectedKeys={selectedKey ? [selectedKey] : []}
      items={items}
      onClick={({ key }) => {
        navigate(key);
      }}
      style={{ borderInlineEnd: 'none', background: 'transparent' }}
    />
  );
}
