import { create } from 'zustand';

export type TabItem = {
  /**
   * key = pathname：**一条路由一个标签**。
   * 不要让 key 含 search —— 否则「筛选用 replace（不污染历史）」会被抵消：
   * search 一变 key 就变，照样新开一个标签，10 条上限一到就把用户正在用的标签挤掉。
   */
  key: string;
  title: string;
  /** 该标签最后一次的 query。切回标签时用它还原筛选，避免"切回来筛选全丢"。 */
  search: string;
};

/** 多标签上限：没有上限 = 内存单调增长，开一天浏览器就卡死（R7 / 坑 #6） */
export const MAX_TABS = 10;

type TabsState = {
  tabs: TabItem[];
  current: string;
  /** 打开/激活标签；超过上限时按 LRU 关闭最久未用的（不动当前标签） */
  openTab: (tab: TabItem) => void;
  /** 关闭标签；返回关闭后应该跳转的 key（没有可跳的返回 null） */
  closeTab: (key: string) => string | null;
  closeOthers: (key: string) => void;
  reset: () => void;
};

export const useTabsStore = create<TabsState>()((set, get) => ({
  tabs: [],
  current: '',

  openTab: (tab) => {
    const { tabs } = get();
    const exists = tabs.some((item) => item.key === tab.key);
    const activated = exists
      ? tabs.map((item) => (item.key === tab.key ? { ...item, title: tab.title, search: tab.search } : item))
      : [...tabs, tab];
    // LRU：最近激活的放末尾；超限时从头部关（最多关到只剩当前标签）
    const index = activated.findIndex((item) => item.key === tab.key);
    const [active] = activated.splice(index, 1);
    if (active) activated.push(active);
    while (activated.length > MAX_TABS) {
      activated.shift();
    }
    set({ tabs: activated, current: tab.key });
  },

  closeTab: (key) => {
    const { tabs, current } = get();
    const index = tabs.findIndex((item) => item.key === key);
    if (index < 0) return null;
    const remaining = tabs.filter((item) => item.key !== key);
    if (key === current) {
      const next = remaining[index] ?? remaining[index - 1] ?? null;
      set({ tabs: remaining, current: next?.key ?? '' });
      return next?.key ?? null;
    }
    set({ tabs: remaining });
    return null;
  },

  closeOthers: (key) => {
    set((state) => ({
      tabs: state.tabs.filter((item) => item.key === key || item.key === state.current),
      current: key,
    }));
  },

  reset: () => set({ tabs: [], current: '' }),
}));
