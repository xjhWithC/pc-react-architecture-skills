import { Tabs } from 'antd';
import { useEffect } from 'react';
import { useLocation, useMatches, useNavigate } from 'react-router-dom';

import { useTabsStore } from '@/stores/tabs';

type RouteHandle = { title?: string };

/**
 * 多标签（40px）：标签 key = **pathname**，标题取路由 handle.title。
 * 筛选与分页只改当前标签的 search（分别用 replace / push），**不新开标签**；
 * 每个标签记住自己最后的 search，切回时用它还原筛选。
 * React 没有 keep-alive：切回标签靠 TanStack Query 的 staleTime 不重新请求，
 * 组件内局部状态（滚动位置/未提交表单）会丢 —— 这是选定的 A 方案，写进 ADR。
 */
export function TabsBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const matches = useMatches();
  const tabs = useTabsStore((state) => state.tabs);
  const current = useTabsStore((state) => state.current);
  const openTab = useTabsStore((state) => state.openTab);
  const closeTab = useTabsStore((state) => state.closeTab);

  const lastTitle = (matches[matches.length - 1]?.handle as RouteHandle | undefined)?.title ?? '';
  /* 标签身份只认 pathname：筛选/分页只改当前标签的 search，不新开标签 */
  const tabKey = location.pathname;
  const tabSearch = location.search;

  useEffect(() => {
    if (!lastTitle) return;
    openTab({ key: tabKey, title: lastTitle, search: tabSearch });
    document.title = `${lastTitle} · ${import.meta.env.VITE_APP_TITLE}`;
  }, [lastTitle, openTab, tabKey, tabSearch]);

  if (tabs.length === 0) return null;

  return (
    <div className="app-tabs">
      <Tabs
        type="editable-card"
        hideAdd
        size="small"
        activeKey={current}
        items={tabs.map((tab) => ({ key: tab.key, label: tab.title, closable: tabs.length > 1 }))}
        onChange={(key) => {
          /* 切回标签：带上该标签记住的 search，否则筛选状态会丢 */
          const target = tabs.find((tab) => tab.key === key);
          navigate(`${key}${target?.search ?? ''}`);
        }}
        onEdit={(targetKey, action) => {
          if (action !== 'remove' || typeof targetKey !== 'string') return;
          const next = closeTab(targetKey);
          if (!next) return;
          /* 关闭后跳转同样要带上目标标签的 search */
          const target = tabs.find((tab) => tab.key === next);
          navigate(`${next}${target?.search ?? ''}`);
        }}
      />
    </div>
  );
}
